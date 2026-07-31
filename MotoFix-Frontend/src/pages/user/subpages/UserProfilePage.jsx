import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import { Edit, Camera, MapPin, User, Phone, Mail, X, FileText } from 'lucide-react';
import { apiFetchUser } from '../../../services/api';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const UserProfilePage = ({ currentUser, setCurrentUser }) => {
    const [profile, setProfile] = useState({ fullName: '', email: '', phone: '', address: '', profilePicture: '', twoFactorEnabled: false });
    const [isEditing, setIsEditing] = useState(false);
    const [isFetchingLocation, setIsFetchingLocation] = useState(false);
    const [initialProfile, setInitialProfile] = useState({});
    const fileInputRef = useRef(null);

    // 2FA & Export States
    const [is2FAModalOpen, setIs2FAModalOpen] = useState(false);
    const [is2FADisableModalOpen, setIs2FADisableModalOpen] = useState(false);
    const [qrCode, setQrCode] = useState('');
    const [secret, setSecret] = useState('');
    const [totpCode, setTotpCode] = useState('');
    const [is2FALoading, setIs2FALoading] = useState(false);
    const [isExporting, setIsExporting] = useState(false);

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await apiFetchUser('/profile');
                const data = await response.json();
                const profileData = { ...data.data, address: data.data.address || '', twoFactorEnabled: data.data.twoFactorEnabled || false };
                setProfile(profileData);
                setInitialProfile(profileData);
            } catch (error) {
                toast.error(error.message || "Failed to fetch profile.");
            }
        };
        fetchProfile();
    }, []);

    const handleFetchLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Geolocation is not supported by your browser.");
            return;
        }
        setIsFetchingLocation(true);
        toast.info("Accessing GPS satellites...");
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                try {
                    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
                    if (!response.ok) throw new Error('Failed to convert location to address.');
                    const data = await response.json();
                    if (data && data.display_name) {
                        setProfile(p => ({ ...p, address: data.display_name }));
                        toast.success("Coordinates resolved successfully!");
                    } else {
                        throw new Error('Could not find address from coordinates.');
                    }
                } catch (error) {
                    toast.error(error.message);
                } finally {
                    setIsFetchingLocation(false);
                }
            },
            (error) => {
                toast.error("Geolocation permission denied. Please check your system settings.");
                setIsFetchingLocation(false);
            }
        );
    };

    const handleSave = async () => {
        const formData = new FormData();
        formData.append('fullName', profile.fullName);
        formData.append('email', profile.email);
        formData.append('phone', profile.phone);
        formData.append('address', profile.address);
        if (profile.newProfilePicture) {
            formData.append('profilePicture', profile.newProfilePicture);
        }
        try {
            const response = await apiFetchUser('/profile', {
                method: 'PUT',
                body: formData
            });
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.message || "Failed to update profile.");
            }
            
            const updatedData = { ...data.data, address: data.data.address || '' };
            setProfile(updatedData);
            setInitialProfile(updatedData);
            setCurrentUser(updatedData); // Update parent state
            setIsEditing(false);
            toast.success(data.message || 'Profile spec updated successfully!');
        } catch (error) {
            toast.error(error.message || 'Failed to update profile.');
        }
    };

    const handleCancel = () => {
        setProfile(initialProfile);
        setIsEditing(false);
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setProfile(p => ({ ...p, profilePictureUrl: URL.createObjectURL(file), newProfilePicture: file }));
        }
    };

    const handleImageError = (e) => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.fullName || 'U')}&background=F5F3E7&color=111118&size=128`; };
    const profilePictureSrc = profile.profilePictureUrl || (profile.profilePicture ? `http://192.168.1.100:5050/${profile.profilePicture}` : `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.fullName || 'U')}&background=F5F3E7&color=111118&size=128`);

    // 2FA Handlers
    const handleStart2FASetup = async () => {
        setIs2FALoading(true);
        try {
            const response = await apiFetchUser('/2fa/setup', { method: 'POST' });
            const data = await response.json();
            if (data.success) {
                setQrCode(data.qrCode);
                setSecret(data.secret);
                setTotpCode('');
                setIs2FAModalOpen(true);
            }
        } catch (error) {
            toast.error(error.message || "Failed to initiate 2FA setup.");
        } finally {
            setIs2FALoading(false);
        }
    };

    const handleConfirm2FASetup = async (e) => {
        e.preventDefault();
        if (totpCode.trim().length !== 6) {
            toast.error("Please enter a valid 6-digit code.");
            return;
        }
        setIs2FALoading(true);
        try {
            const response = await apiFetchUser('/2fa/verify', {
                method: 'POST',
                body: JSON.stringify({ token: totpCode })
            });
            const data = await response.json();
            if (data.success) {
                setProfile(prev => ({ ...prev, twoFactorEnabled: true }));
                setInitialProfile(prev => ({ ...prev, twoFactorEnabled: true }));
                setIs2FAModalOpen(false);
                setTotpCode('');
                toast.success("Two-Factor Authentication enabled successfully!");
            }
        } catch (error) {
            toast.error(error.message || "2FA verification failed.");
        } finally {
            setIs2FALoading(false);
        }
    };

    const handleDisable2FA = async (e) => {
        e.preventDefault();
        if (totpCode.trim().length !== 6) {
            toast.error("Please enter a valid 6-digit code.");
            return;
        }
        setIs2FALoading(true);
        try {
            const response = await apiFetchUser('/2fa/disable', {
                method: 'POST',
                body: JSON.stringify({ token: totpCode })
            });
            const data = await response.json();
            if (data.success) {
                setProfile(prev => ({ ...prev, twoFactorEnabled: false }));
                setInitialProfile(prev => ({ ...prev, twoFactorEnabled: false }));
                setIs2FADisableModalOpen(false);
                setTotpCode('');
                toast.success("Two-Factor Authentication has been disabled.");
            }
        } catch (error) {
            toast.error(error.message || "Failed to disable 2FA.");
        } finally {
            setIs2FALoading(false);
        }
    };

    // GDPR Export Handler
    const handleExportUserData = async () => {
        setIsExporting(true);
        try {
            const response = await apiFetchUser('/export-data');
            const data = await response.json();
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", `motofix_gdpr_export_${Date.now()}.json`);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            toast.success("Personal data exported successfully!");
        } catch (error) {
            toast.error(error.message || "Failed to export data.");
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="space-y-8 max-w-5xl mx-auto text-[#111118]">
            {/* Header section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/08 pb-5">
                <div>
                    <h1 className="text-3xl font-black tracking-tight leading-none">
                        Rider Profile
                    </h1>
                    <p className="text-sm text-[#4A4A65] mt-1.5 max-w-xl">
                        View and update your personal details, secure contact coordinates, and primary pick-up address.
                    </p>
                </div>
                {!isEditing && (
                    <Button 
                        onClick={() => setIsEditing(true)} 
                        className="shrink-0 h-11 !px-5 text-sm font-semibold text-[#0D0D14] bg-gradient-to-r from-[#F5C000] to-[#E6B000] shadow-[0_4px_16px_rgba(245,192,0,0.3)] hover:shadow-[0_6px_24px_rgba(245,192,0,0.45)] hover:-translate-y-0.5 transition-all duration-200"
                    >
                        <Edit size={14} /> Edit Profile Details
                    </Button>
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Card: Avatar Card */}
                <div className="lg:col-span-1 space-y-6">
                    <Card className="p-0 overflow-hidden relative border border-black/08 bg-white rounded-2xl shadow-sm">
                        {/* Upper Accent Banner */}
                        <div className="h-28 bg-[#FDFDF8] relative flex items-center justify-center overflow-hidden">
                            <div className="absolute inset-0 opacity-[0.05] bg-[linear-gradient(45deg,#F5C000_25%,transparent_25%,transparent_50%,#F5C000_50%,#F5C000_75%,transparent_75%,transparent)] bg-[length:40px_40px]"></div>
                            <div className="absolute bottom-0 left-0 w-full h-1 bg-[#F5C000]"></div>
                        </div>

                        {/* Profile Info Content */}
                        <div className="px-6 pb-8 pt-0 flex flex-col items-center -mt-14 relative z-10 text-center">
                            <div className="relative group">
                                <img 
                                    key={profilePictureSrc} 
                                    src={profilePictureSrc} 
                                    alt="Profile avatar" 
                                    className="w-28 h-28 rounded-full object-cover ring-4 ring-[#F5C000]/30 shadow-md bg-white" 
                                    onError={handleImageError} 
                                />
                                {isEditing && (
                                    <div 
                                        onClick={() => fileInputRef.current.click()}
                                        className="absolute inset-0 bg-black/60 hover:bg-black/75 rounded-full flex flex-col items-center justify-center text-white cursor-pointer opacity-0 group-hover:opacity-100 transition-all duration-200 border-2 border-[#F5C000]"
                                    >
                                        <Camera size={18} className="mb-1 text-[#F5C000] animate-pulse" />
                                        <span className="text-[9px] font-bold uppercase tracking-wider">Change Photo</span>
                                    </div>
                                )}
                            </div>
                            
                            {isEditing && (
                                <input 
                                    type="file" 
                                    ref={fileInputRef} 
                                    onChange={handleFileChange} 
                                    className="hidden" 
                                    accept="image/*" 
                                />
                            )}

                            <h2 className="text-lg font-black mt-4 text-[#111118] tracking-tight">
                                {profile.fullName || 'Rider Profile'}
                            </h2>
                            <p className="text-[10px] text-[#B8860B] font-bold tracking-widest uppercase mt-1">
                                MEMBER CREW
                            </p>
                            
                            <div className="w-full border-t border-black/07 mt-6 pt-5 flex justify-center">
                                <div className="text-center">
                                    <p className="text-[10px] text-[#8A8AA8] font-bold uppercase tracking-widest">Verification Status</p>
                                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 mt-2.5 rounded-full text-[10px] font-bold uppercase tracking-widest bg-green-500/10 text-green-600 border border-green-500/20">
                                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span> Active Rider
                                    </span>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>

                {/* Right Card: Fields Details Grid */}
                <div className="lg:col-span-2">
                    <Card className="bg-white border border-black/08 rounded-2xl p-6 md:p-8 relative overflow-hidden shadow-sm">
                        <div className="absolute top-0 left-0 w-1 h-full bg-[#F5C000]" />

                        <h3 className="text-base font-bold text-[#111118] uppercase tracking-wider mb-6 flex items-center gap-2 border-b border-black/07 pb-3">
                            <User size={18} className="text-[#F5C000]" />
                            Rider Specifications
                        </h3>

                        <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <Input 
                                    id="fullName" 
                                    label="Full Identity Name" 
                                    name="fullName" 
                                    value={profile.fullName || ''} 
                                    onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} 
                                    disabled={!isEditing} 
                                    placeholder="Enter your full name"
                                    className="focus:ring-[#F5C000] focus:border-[#F5C000]"
                                />
                                <Input 
                                    id="email" 
                                    label="Contact Email Address" 
                                    name="email" 
                                    type="email" 
                                    value={profile.email || ''} 
                                    onChange={(e) => setProfile({ ...profile, email: e.target.value })} 
                                    disabled={!isEditing} 
                                    placeholder="yourname@example.com"
                                    className="focus:ring-[#F5C000] focus:border-[#F5C000]"
                                />
                            </div>

                            <Input 
                                id="phone" 
                                label="Mobile Phone Coordinates" 
                                name="phone" 
                                value={profile.phone || ''} 
                                onChange={(e) => setProfile({ ...profile, phone: e.target.value })} 
                                disabled={!isEditing} 
                                placeholder="+977 98XXXXXXXX"
                                className="focus:ring-[#F5C000] focus:border-[#F5C000]"
                            />

                            <div className="space-y-1.5">
                                <label htmlFor="address" className="block text-xs font-bold text-[#4A4A65] uppercase tracking-wider">
                                    Primary Workshop Pickup Address
                                </label>
                                <div className="flex gap-2">
                                    <textarea 
                                        id="address" 
                                        name="address" 
                                        rows="3"
                                        className="w-full px-4 py-2.5 bg-[#FDFDF8] border border-black/10 focus:border-[#F5C000] focus:outline-none focus:ring-1 focus:ring-[#F5C000]/30 text-[#111118] text-sm rounded-xl placeholder:text-[#8A8AA8] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        value={profile.address || ''}
                                        onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                                        disabled={!isEditing || isFetchingLocation}
                                        placeholder="Fetch coordinates via Satellite GPS or enter address manually..."
                                    />
                                    {isEditing && (
                                        <button 
                                            type="button" 
                                            onClick={handleFetchLocation} 
                                            disabled={isFetchingLocation} 
                                            className="shrink-0 rounded-xl border border-black/10 hover:border-[#F5C000] bg-[#FDFDF8] hover:bg-[#F5F3E7] text-[#4A4A65] hover:text-[#B8860B] transition-colors w-12 h-12 flex items-center justify-center self-end disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                            title="Auto-detect Dynamic Address Coordinates"
                                        >
                                            <MapPin size={18} className={isFetchingLocation ? 'animate-bounce text-[#B8860B]' : ''} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {isEditing && (
                                <div className="flex items-center justify-end gap-3 pt-6 border-t border-black/07 mt-8">
                                    <Button 
                                        variant="secondary" 
                                        onClick={handleCancel} 
                                        className="!px-6 !py-2.5 text-xs font-semibold !bg-[#F5F3E7] hover:!bg-black/05 text-[#111118] transition-all duration-200"
                                    >
                                        Cancel Changes
                                    </Button>
                                    <Button 
                                        onClick={handleSave} 
                                        className="!px-6 !py-2.5 text-xs font-semibold text-[#0D0D14] bg-gradient-to-r from-[#F5C000] to-[#E6B000]"
                                    >
                                        Save Changes
                                    </Button>
                                </div>
                            )}
                        </div>
                    </Card>
                </div>
            </div>

            {/* Security & GDPR Privacy Section */}
            <Card className="bg-white border border-black/08 rounded-2xl p-6 md:p-8 relative overflow-hidden shadow-sm mt-6">
                <div className="absolute top-0 left-0 w-1 h-full bg-[#F5C000]" />

                <h3 className="text-base font-bold text-[#111118] uppercase tracking-wider mb-6 flex items-center gap-2 border-b border-black/07 pb-3">
                    <span className="text-xl">🛡️</span>
                    Security & Privacy Configuration
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Two-Factor Authentication Management */}
                    <div className="p-5 border border-black/08 rounded-xl space-y-4 bg-[#FDFDF8]">
                        <div className="flex items-center gap-2.5">
                            <span className="text-2xl">🔑</span>
                            <div>
                                <h4 className="font-bold text-sm text-[#111118] uppercase tracking-wide">Two-Factor Authentication (2FA)</h4>
                                <p className="text-[11px] text-[#4A4A65] mt-0.5">Protect your login credentials using a Google Authenticator TOTP token.</p>
                            </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-black/05">
                            <span className="text-xs font-semibold text-[#4A4A65] uppercase tracking-wider">
                                Status: {' '}
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${profile.twoFactorEnabled ? 'bg-green-500/10 text-green-600 border border-green-500/20' : 'bg-black/05 text-[#4A4A65]'}`}>
                                    {profile.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                                </span>
                            </span>
                            {profile.twoFactorEnabled ? (
                                <Button variant="danger" className="!py-1.5 !px-3.5 !text-[10px] font-bold tracking-wider uppercase h-9" onClick={() => setIs2FADisableModalOpen(true)} disabled={is2FALoading}>
                                    Disable 2FA
                                </Button>
                            ) : (
                                <Button className="!py-1.5 !px-3.5 !text-[10px] font-bold tracking-wider uppercase bg-[#F5C000] text-[#0D0D14] h-9" onClick={handleStart2FASetup} disabled={is2FALoading}>
                                    Enable 2FA
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* GDPR Export */}
                    <div className="p-5 border border-black/08 rounded-xl space-y-4 bg-[#FDFDF8]">
                        <div className="flex items-center gap-2.5">
                            <span className="text-2xl">📥</span>
                            <div>
                                <h4 className="font-bold text-sm text-[#111118] uppercase tracking-wide">GDPR Data Portability</h4>
                                <p className="text-[11px] text-[#4A4A65] mt-0.5">Download a structured JSON transcript containing all your personal details.</p>
                            </div>
                        </div>
                        <div className="pt-2 flex justify-end border-t border-black/05">
                            <Button variant="secondary" className="!py-1.5 !px-4 !text-[10px] font-bold tracking-wider uppercase !bg-[#F5F3E7] text-[#111118] h-9" onClick={handleExportUserData} disabled={isExporting}>
                                {isExporting ? 'Exporting...' : <><FileText size={12} /> Export My Data</>}
                            </Button>
                        </div>
                    </div>
                </div>
            </Card>

            {/* 2FA Setup Activation Modal */}
            {is2FAModalOpen && (
                <div className="fixed inset-0 bg-black/60 z-50 flex justify-center items-center p-4">
                    <Card className="w-full max-w-md relative animate-fade-in-up bg-white border border-black/10">
                        <button onClick={() => setIs2FAModalOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-[#111118] cursor-pointer">
                            <X size={20} />
                        </button>
                        <h3 className="text-lg font-black text-[#111118] mb-2 uppercase tracking-tight">Setup Google Authenticator</h3>
                        <p className="text-xs text-[#4A4A65] mb-4">
                            1. Scan the QR code below using your authentication app (e.g. Google Authenticator, Authy).
                        </p>
                        <div className="flex justify-center mb-4 bg-white p-3 rounded-lg border border-black/08 max-w-[180px] mx-auto">
                            <img src={qrCode} alt="2FA QR Code" className="w-36 h-36 object-contain" />
                        </div>
                        <p className="text-xs text-[#4A4A65] mb-4">
                            2. Alternatively, enter this manual setup secret key: 
                            <code className="block mt-1.5 p-2 bg-[#F5F3E7] text-red-600 font-mono text-[11px] text-center select-all rounded-lg border border-black/05">{secret}</code>
                        </p>
                        <form onSubmit={handleConfirm2FASetup} className="space-y-4 border-t border-black/08 pt-4">
                            <Input
                                id="totpCode"
                                label="3. Enter 6-Digit Verification Code"
                                type="text"
                                pattern="\d{6}"
                                maxLength="6"
                                placeholder="000000"
                                value={totpCode}
                                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                                required
                                className="focus:ring-[#F5C000] focus:border-[#F5C000]"
                            />
                            <div className="flex justify-end gap-3 pt-2">
                                <Button type="button" variant="secondary" onClick={() => setIs2FAModalOpen(false)} className="!bg-[#F5F3E7] text-[#111118]">
                                    Cancel
                                </Button>
                                <Button type="submit" className="bg-[#F5C000] text-[#0D0D14]" disabled={is2FALoading}>
                                    {is2FALoading ? 'Verifying...' : 'Verify & Enable'}
                                </Button>
                            </div>
                        </form>
                    </Card>
                </div>
            )}

            {/* 2FA Disable Modal */}
            {is2FADisableModalOpen && (
                <div className="fixed inset-0 bg-black/60 z-50 flex justify-center items-center p-4">
                    <Card className="w-full max-w-md relative animate-fade-in-up bg-white border border-black/10">
                        <button onClick={() => setIs2FADisableModalOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-[#111118] cursor-pointer">
                            <X size={20} />
                        </button>
                        <h3 className="text-lg font-black text-[#111118] mb-2 uppercase tracking-tight">Disable Two-Factor Authentication</h3>
                        <p className="text-xs text-[#4A4A65] mb-4">
                            To deactivate Google Authenticator protection, please enter a valid 6-digit verification code below.
                        </p>
                        <form onSubmit={handleDisable2FA} className="space-y-4">
                            <Input
                                id="disableCode"
                                label="6-Digit Authenticator Verification Code"
                                type="text"
                                pattern="\d{6}"
                                maxLength="6"
                                placeholder="000000"
                                value={totpCode}
                                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                                required
                                className="focus:ring-[#F5C000] focus:border-[#F5C000]"
                            />
                            <div className="flex justify-end gap-3 pt-2">
                                <Button type="button" variant="secondary" onClick={() => setIs2FADisableModalOpen(false)} className="!bg-[#F5F3E7] text-[#111118]">
                                    Cancel
                                </Button>
                                <Button type="submit" variant="danger" disabled={is2FALoading}>
                                    {is2FALoading ? 'Deactivating...' : 'Confirm Disable'}
                                </Button>
                            </div>
                        </form>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default UserProfilePage;