import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import { toast } from 'sonner';
import { Mail, User, Phone, MapPin, Coins, ShieldCheck, ArrowRight, Camera, Gift, CreditCard, Clock, Trash2, AlertTriangle, Upload } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { fetchLoyaltyTransactions, uploadAvatar, deleteUserAccount } from '../../lib/api';
import { format } from 'date-fns';
import { supabase } from '../../lib/supabase';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { validateNigerianPhone } from '../../lib/utils';

export function AccountSettings() {
  const { user, signOut } = useAuth();
  const { profile, updateProfile, refreshProfile, loading: profileLoading } = useProfile();
  const settings = useSiteSettings();
  const loyaltyEnabled = settings.loyalty_enabled === 'true';
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Loyalty state
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loyaltyLoading, setLoyaltyLoading] = useState(false);
  const [showLoyalty, setShowLoyalty] = useState(false);

  // Delete account state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setName(profile?.full_name || user?.user_metadata?.full_name || user?.user_metadata?.name || '');
    setPhone(profile?.phone || '');
    setAddress(profile?.address || '');
    setAvatarUrl(profile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '');
  }, [profile, user]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (phone && !validateNigerianPhone(phone)) {
      toast.error('Please enter a valid Nigerian phone number');
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({ full_name: name, phone, address });
      toast.success('Your profile has been updated!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file.'); return; }
    setUploadingAvatar(true);
    try {
      const url = await uploadAvatar(file, user.id);
      setAvatarUrl(url);
      await refreshProfile();
      toast.success('Profile photo updated!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload photo. Ensure avatars bucket exists in Supabase Storage.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleLoadLoyalty = async () => {
    if (!user) return;
    setShowLoyalty(true);
    setLoyaltyLoading(true);
    try {
      const txs = await fetchLoyaltyTransactions(user.id);
      setTransactions(txs || []);
    } catch {
      toast.error('Failed to load loyalty history.');
    } finally {
      setLoyaltyLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    setDeleting(true);
    try {
      // Secure backend deletion flow
      await deleteUserAccount();
      await signOut();
      navigate('/');
      toast.success('Your account has been permanently purged.');
    } catch {
      toast.error('Failed to delete account. Please contact support.');
    } finally {
      setDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  const getTxConfig = (type: string) => {
    if (type === 'earned') return { color: 'bg-green-100', textColor: 'text-green-700', icon: Gift, sign: '+' };
    if (type === 'redeemed') return { color: 'bg-amber-100', textColor: 'text-amber-700', icon: CreditCard, sign: '' };
    return { color: 'bg-red-100', textColor: 'text-red-600', icon: Clock, sign: '' };
  };

  if (profileLoading) {
    return (
      <div className="space-y-6 animate-pulse p-8">
        <div className="h-8 w-64 bg-gray-100 rounded-lg"></div>
        <div className="h-64 bg-gray-50 rounded-[32px]"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-8">
      {/* Delete Account Dialog */}
      {showDeleteDialog && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <h3 className="text-xl font-black text-gray-900 mb-2">Delete Your Account</h3>
            <p className="text-sm text-gray-500 mb-4 leading-relaxed">
              This is permanent and cannot be undone. All your account data and order history will be erased.
            </p>
            <p className="text-sm font-bold text-gray-700 mb-3">Type <span className="text-red-600 font-black">DELETE</span> to confirm:</p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE"
              className="w-full px-4 py-3 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl font-mono font-bold text-sm mb-6 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200"
            />
            <div className="flex gap-3">
              <button
                onClick={() => { setShowDeleteDialog(false); setDeleteConfirmText(''); }}
                className="flex-1 px-4 py-3 border border-gray-200 text-gray-700 rounded-2xl font-bold hover:bg-gray-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== 'DELETE' || deleting}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-2xl font-bold hover:bg-red-700 transition-all disabled:opacity-40"
              >
                {deleting ? 'Deleting...' : 'Delete Account'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header with Loyalty Points */}
      <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-[32px] p-8 text-white relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full translate-x-1/2 -translate-y-1/2 blur-3xl"></div>
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-center sm:text-left">
            {/* Avatar */}
            <div className="relative group shrink-0">
              <div className="w-20 h-20 rounded-[24px] overflow-hidden bg-white/10 border border-white/20 flex items-center justify-center">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-10 h-10 text-white" />
                )}
              </div>
              <button
                type="button"
                aria-label="Upload profile photo"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-primary text-primary-foreground border-2 border-gray-900 shadow-lg flex items-center justify-center hover:bg-primary/90 active:scale-95 transition-all cursor-pointer"
              >
                {uploadingAvatar ? <Upload className="w-4 h-4 animate-bounce" aria-hidden="true" /> : <Camera className="w-4 h-4" aria-hidden="true" />}
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{name || 'LIMA Member'}</h2>
              <p className="text-gray-200 font-medium break-all">{user?.email}</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{uploadingAvatar ? 'Uploading photo...' : 'Change profile photo'}</span>
              </button>
            </div>
          </div>

          {loyaltyEnabled && (
            <button
              onClick={handleLoadLoyalty}
              className="bg-white/10 backdrop-blur-xl p-6 rounded-[28px] border border-white/20 flex items-center gap-4 hover:bg-white/20 transition-all text-left"
            >
              <div className="w-12 h-12 bg-primary rounded-2xl flex items-center justify-center text-primary-foreground shadow-lg shadow-primary/20">
                <Coins className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-amber-300 mb-0.5">LIMA Rewards Balance</div>
                <div className="text-2xl font-black tabular-nums">{profile?.loyalty_points || 0} <span className="text-sm font-medium text-gray-200">Points</span></div>
                <div className="text-[10px] text-gray-200 font-medium mt-0.5">≈ ₦{profile?.loyalty_points || 0} value · Click for history</div>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Loyalty History Panel */}
      {loyaltyEnabled && showLoyalty && (
        <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm p-8">
          <h3 className="text-lg font-black text-gray-900 mb-6 flex items-center gap-2">
            <Gift className="w-5 h-5 text-primary" /> Loyalty Transaction History
          </h3>
          {loyaltyLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => <div key={i} className="h-14 bg-gray-50 rounded-2xl animate-pulse" />)}
            </div>
          ) : transactions.length === 0 ? (
            <p className="text-center text-gray-600 py-8 font-medium">No loyalty transactions yet. Place an order to start earning!</p>
          ) : (
            <div className="space-y-3">
              {transactions.map((tx) => {
                const cfg = getTxConfig(tx.type);
                const Icon = cfg.icon;
                const txDate = tx.earned_at || tx.created_at;
                return (
                  <div key={tx.id} className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50/50 border border-gray-100 hover:border-gray-200 transition-colors">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cfg.color}`}>
                      <Icon className={`w-5 h-5 ${cfg.textColor}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-gray-900">{tx.description || 'Transaction'}</div>
                      <div className="text-xs text-gray-600 font-medium">{txDate ? format(new Date(txDate), 'MMM dd, yyyy · h:mm a') : '—'}</div>
                    </div>
                    <div className={`text-sm font-black ${cfg.textColor}`}>
                      {cfg.sign}{tx.points > 0 ? '+' : ''}{tx.points} pts
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Form Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-[40px] shadow-sm border border-gray-100 p-8">
            <h3 className="text-xl font-bold text-gray-900 mb-8 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Profile Information
            </h3>
            <form onSubmit={handleUpdate} className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-600 mb-2 ml-1">Email (Read Only)</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-gray-500" />
                    </div>
                    <input type="email" value={user?.email || ''} disabled className="w-full pl-12 pr-4 py-4 bg-gray-100 border border-gray-200 rounded-2xl text-sm font-semibold text-gray-600 cursor-not-allowed" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-600 mb-2 ml-1">Display Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-gray-500" />
                    </div>
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full pl-12 pr-4 py-4 bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all text-sm font-semibold outline-none" placeholder="Your full name" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-600 mb-2 ml-1">Phone Number</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Phone className="h-5 w-5 text-gray-500" />
                  </div>
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full pl-12 pr-4 py-4 bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all text-sm font-semibold outline-none" placeholder="+234 XXX XXXX" />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-600 mb-2 ml-1">Delivery Address</label>
                <div className="relative">
                  <div className="absolute top-4 left-4 pointer-events-none">
                    <MapPin className="h-5 w-5 text-gray-500" />
                  </div>
                  <textarea rows={3} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full pl-12 pr-4 py-4 bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all text-sm font-semibold outline-none resize-none" placeholder="Provide your default shipping address" />
                </div>
              </div>

              <button disabled={isSaving} type="submit" className="w-full py-4 bg-primary text-primary-foreground hover:bg-primary/90 font-black rounded-2xl transition-all shadow-xl uppercase tracking-widest">
                {isSaving ? 'Updating Profile...' : 'Save Profile Changes'}
              </button>
            </form>
          </div>

          {/* Danger Zone */}
          <div className="bg-white rounded-[32px] border border-red-100 p-8">
            <h3 className="text-lg font-black text-red-600 mb-2 flex items-center gap-2">
              <Trash2 className="w-5 h-5" /> Danger Zone
            </h3>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Permanently delete your account and all associated data. This action cannot be reversed.
            </p>
            <button
              onClick={() => setShowDeleteDialog(true)}
              className="px-6 py-3 border border-red-200 text-red-600 rounded-2xl text-sm font-bold hover:bg-red-50 transition-all"
            >
              Delete My Account
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="bg-amber-50 rounded-[40px] p-8 border border-amber-200">
            <h4 className="text-lg font-black text-amber-900 mb-4">Security</h4>
            <p className="text-sm text-amber-900/80 font-medium mb-8 leading-relaxed">Need to update your login credentials or recover access?</p>
            <Link to="/forgot-password" className="w-full py-4 bg-white text-amber-900 border border-amber-200 rounded-2xl font-bold flex items-center justify-between px-6 hover:bg-amber-100 transition-colors group">
              <span>Change Password</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="bg-gray-900 rounded-[40px] p-8 text-white">
            <h4 className="text-lg font-black mb-4">Need Help?</h4>
            <p className="text-sm text-gray-300 font-medium mb-8">Our support team is available during business hours for account queries.</p>
            <Link to="/contact" className="inline-flex items-center text-amber-300 font-bold hover:underline">
              Contact Support Hub →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
