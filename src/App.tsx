/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Heart, 
  Search, 
  MapPin, 
  Phone, 
  Trophy, 
  User, 
  Bell, 
  Filter, 
  Calendar, 
  Award,
  ChevronRight,
  Droplets,
  Zap,
  Info,
  LogOut,
  Edit2,
  Save,
  X,
  CheckCircle2,
  Camera,
  Lock,
  Cloud,
  Plus,
  Droplet,
  Clock,
  Building2,
  MessageSquare,
  Share2,
  ThumbsUp,
  Image as ImageIcon,
  Send
} from 'lucide-react';
import { DONORS, BLOOD_GROUPS, DISTRICTS, Donor, TRANSLATIONS } from './constants';
import { signInWithGoogle, logout, auth, db } from './lib/firebase';
import { doc, setDoc, updateDoc, serverTimestamp, collection, query, orderBy, addDoc, onSnapshot, arrayUnion, arrayRemove, increment } from 'firebase/firestore';
import { useAuthState } from 'react-firebase-hooks/auth';
import { useDocument, useCollectionData } from 'react-firebase-hooks/firestore';

// @ts-ignore
import domtoimage from 'dom-to-image-more';
import jsPDF from 'jspdf';

interface FirestoreErrorInfo {
  error: string;
  operationType: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';
  path: string | null;
  authInfo: {
    userId: string;
    email: string;
    emailVerified: boolean;
    isAnonymous: boolean;
    providerInfo: { providerId: string; displayName: string; email: string; }[];
  }
}

const handleFirestoreError = (error: any, operationType: FirestoreErrorInfo['operationType'], path: string | null = null) => {
  if (error?.code === 'permission-denied' || error?.message?.includes('insufficient permissions')) {
    const authInfo = auth.currentUser ? {
      userId: auth.currentUser.uid,
      email: auth.currentUser.email || '',
      emailVerified: auth.currentUser.emailVerified,
      isAnonymous: auth.currentUser.isAnonymous,
      providerInfo: auth.currentUser.providerData.map(p => ({
        providerId: p.providerId,
        displayName: p.displayName || '',
        email: p.email || '',
      })),
    } : {
      userId: 'not-authenticated',
      email: '',
      emailVerified: false,
      isAnonymous: true,
      providerInfo: [],
    };

    const errorInfo: FirestoreErrorInfo = {
      error: error.message,
      operationType,
      path,
      authInfo,
    };
    throw new Error(JSON.stringify(errorInfo));
  }
  throw error;
};

type Tab = 'home' | 'directory' | 'leaderboard' | 'profile';

export default function App() {
  const [firebaseUser, loading] = useAuthState(auth);
  const [localUser, setLocalUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [upazilaQuery, setUpazilaQuery] = useState('');
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
  const [callDonor, setCallDonor] = useState<Donor | null>(null);
  const [copied, setCopied] = useState(false);

  // Initialize local user if not logged in
  useEffect(() => {
    if (!loading && !firebaseUser) {
      const saved = localStorage.getItem('lifeline_guest_profile');
      if (saved) {
        setLocalUser(JSON.parse(saved));
      } else {
        const guestId = `guest_${Math.random().toString(36).substr(2, 9)}`;
        const guest = {
          uid: guestId,
          name: 'Anonymous Hero',
          isGuest: true,
          points: 0,
          totalDonations: 0,
          isAvailable: true,
          bloodGroup: '',
          district: '',
          upazila: '',
          phone: '',
          nid: '',
          dob: '',
          avatar: `https://i.pravatar.cc/150?u=${guestId}`,
        };
        setLocalUser(guest);
        localStorage.setItem('lifeline_guest_profile', JSON.stringify(guest));
      }
    }
  }, [loading, firebaseUser]);

  const user = firebaseUser || localUser;
  const t = TRANSLATIONS[language];

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (error: any) {
      console.error("Login failed:", error);
      if (error.code === 'auth/unauthorized-domain') {
        alert(language === 'en' 
          ? "This domain is not authorized in Firebase Console. Please add your Netlify domain to Authentication -> Settings -> Authorized Domains." 
          : "এই ডোমেইনটি ফায়ারবেস কনসোলে অনুমোদিত নয়। অনুগ্রহ করে আপনার নেটলিফাই ডোমেইনটি ফায়ারবেস অথেনটিকেশন সেটিংসে যোগ করুন।");
      } else {
        alert(language === 'en' ? "Login failed. Check your internet or pop-up blocker." : "লগইন ব্যর্থ হয়েছে। আপনার ইন্টারনেট বা পপ-আপ ব্লকার চেক করুন।");
      }
    }
  };

  // Fetch or create user profile from Firestore if logged in
  const userDocRef = firebaseUser ? doc(db, 'users', firebaseUser.uid) : null;
  const [userDoc, userLoading] = useDocument(userDocRef);
  
  // profile data precedence: Firestore (if logged in) > LocalUser (guest)
  const userProfile = firebaseUser ? userDoc?.data() : localUser;

  useEffect(() => {
    if (firebaseUser && !userLoading && !userDoc?.exists()) {
      // Initialize profile for new user
      const initProfile = async () => {
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid), {
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || 'Anonymous Hero',
            email: firebaseUser.email,
            avatar: firebaseUser.photoURL || `https://i.pravatar.cc/150?u=${firebaseUser.uid}`,
            points: 0,
            totalDonations: 0,
            isAvailable: true,
            bloodGroup: '',
            district: '',
            upazila: '',
            phone: '',
            nid: '',
            dob: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, 'create', `users/${firebaseUser.uid}`);
        }
      };
      initProfile();
    }
  }, [firebaseUser, userDoc, userLoading]);

  // Fetch all donors from Firestore
  const [firestoreDonors, donorsLoading] = useCollectionData(query(collection(db, 'users')));

  const allDonors = useMemo(() => {
    const fsDonors = (firestoreDonors || []).map((d: any) => ({
      ...d,
      id: d.uid || d.id || d.email, // Prefer uid/id, then email
    })) as Donor[];
    
    // Deduplicate: If fsDonor has same email as DONOR, prefer fsDonor
    const donorEmails = new Set(fsDonors.map(d => d.email));
    let uniqueDonors = [...fsDonors, ...DONORS.filter(d => !donorEmails.has(d.email))];

    // Ensure current user's profile is always visible to them in Explore
    const currentProfileData = firebaseUser ? (userProfile || localUser) : localUser;
    
    if (currentProfileData && currentProfileData.bloodGroup) {
      const exists = uniqueDonors.some(d => 
        (d.uid && d.uid === currentProfileData.uid) || 
        (d.email && d.email === currentProfileData.email)
      );
      if (!exists) {
        uniqueDonors = [{ ...currentProfileData, id: currentProfileData.uid || 'current-user-id' }, ...uniqueDonors];
      }
    }
    
    return uniqueDonors;
  }, [firestoreDonors, localUser, firebaseUser, userProfile]);

  const filteredDonors = useMemo(() => {
    return allDonors.filter(donor => {
      const q = searchQuery.toLowerCase();
      const uq = upazilaQuery.toLowerCase();
      
      const matchesSearch = 
        donor.name.toLowerCase().includes(q) || 
        (donor.phone && donor.phone.includes(q));
        
      const matchesGroup = !selectedGroup || donor.bloodGroup === selectedGroup;
      const matchesDistrict = !selectedDistrict || donor.district === selectedDistrict;
      const matchesUpazila = !uq || (donor.upazila && donor.upazila.toLowerCase().includes(uq));
      
      return matchesSearch && matchesGroup && matchesDistrict && matchesUpazila;
    });
  }, [searchQuery, upazilaQuery, selectedGroup, selectedDistrict, allDonors]);

  const topDonors = useMemo(() => {
    return [...allDonors].sort((a, b) => (b.points || 0) - (a.points || 0));
  }, [allDonors]);

  const handleCopyPhone = (phone: string) => {
    if (!phone) return;
    navigator.clipboard.writeText(phone);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <motion.div 
          animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }} 
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-brand"
        >
          <Heart size={64} fill="currentColor" />
        </motion.div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return <HomeSection 
          onExplore={() => setActiveTab('directory')} 
          t={t} 
          user={user} 
          userProfile={userProfile} 
          language={language} 
        />;
      case 'directory':
        return (
          <DirectorySection 
            donors={filteredDonors}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            upazilaQuery={upazilaQuery}
            setUpazilaQuery={setUpazilaQuery}
            selectedGroup={selectedGroup}
            setSelectedGroup={setSelectedGroup}
            selectedDistrict={selectedDistrict}
            setSelectedDistrict={setSelectedDistrict}
            t={t}
            setCallDonor={setCallDonor}
          />
        );
      case 'leaderboard':
        return <LeaderboardSection donors={topDonors} t={t} />;
      case 'profile':
        return <ProfileSection 
          user={user} 
          userProfile={userProfile} 
          onSave={() => setActiveTab('profile')} 
          t={t}
          language={language}
          setLanguage={setLanguage}
        />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen pb-24 lg:pb-0 lg:pt-20">
      {/* Desktop Header */}
      <header className="hidden lg:flex fixed top-0 left-0 right-0 h-20 bg-white/80 backdrop-blur-md border-b border-slate-200 px-8 items-center justify-between z-50">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveTab('home')}>
          <div className="w-10 h-10 bg-brand rounded-xl flex items-center justify-center text-white shadow-lg shadow-brand/20">
            <Heart size={24} fill="currentColor" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900">LifeLine <span className="text-brand">BD</span></span>
        </div>

        <nav className="flex items-center gap-1">
          <NavLink active={activeTab === 'home'} onClick={() => setActiveTab('home')}>{t.home}</NavLink>
          <NavLink active={activeTab === 'directory'} onClick={() => setActiveTab('directory')}>{t.explore}</NavLink>
          <NavLink active={activeTab === 'leaderboard'} onClick={() => setActiveTab('leaderboard')}>{t.leaderboard}</NavLink>
          <NavLink active={activeTab === 'profile'} onClick={() => setActiveTab('profile')}>{t.profile}</NavLink>
        </nav>

        <div className="flex items-center gap-4">
          <button className="p-2 text-slate-500 hover:text-brand transition-colors relative group">
            <Bell size={20} />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-brand rounded-full border-2 border-white"></span>
          </button>
          <div className="h-8 w-px bg-slate-200 mx-1"></div>
          {firebaseUser ? (
            <button 
              onClick={logout}
              className="flex items-center gap-2 text-slate-600 hover:text-brand font-medium transition-colors"
            >
              <LogOut size={18} />
              <span>{t.leaderboard === 'Leaderboard' ? 'Sign Out' : 'লগ আউট'}</span>
            </button>
          ) : (
            <button 
              onClick={handleLogin}
              className="flex items-center gap-2 text-slate-600 hover:text-brand font-medium transition-colors"
            >
              <User size={18} />
              <span>{t.leaderboard === 'Leaderboard' ? 'Sign In' : 'লগইন'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8 lg:py-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {renderContent()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Navigation */}
      <nav className="lg:hidden fixed bottom-6 left-4 right-4 h-16 bg-white/90 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl flex items-center justify-around px-2 z-50">
        <MobileNavItem 
          active={activeTab === 'home'} 
          onClick={() => setActiveTab('home')} 
          icon={<Heart size={20} />} 
          label={t.home} 
        />
        <MobileNavItem 
          active={activeTab === 'directory'} 
          onClick={() => setActiveTab('directory')} 
          icon={<Search size={20} />} 
          label={t.explore} 
        />
        <MobileNavItem 
          active={activeTab === 'leaderboard'} 
          onClick={() => setActiveTab('leaderboard')} 
          icon={<Trophy size={20} />} 
          label={t.leaderboard} 
        />
        <MobileNavItem 
          active={activeTab === 'profile'} 
          onClick={() => setActiveTab('profile')} 
          icon={<User size={20} />} 
          label={t.profile} 
        />
      </nav>

      {/* Call Now Modal */}
      <AnimatePresence>
        {callDonor && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[2.5rem] p-8 max-w-sm w-full shadow-2xl relative overflow-hidden"
            >
              <button 
                onClick={() => setCallDonor(null)}
                className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X size={24} />
              </button>

              <div className="flex flex-col items-center text-center space-y-6 pt-4">
                <div className="w-24 h-24 rounded-3xl overflow-hidden ring-4 ring-brand/10 p-1 bg-white">
                  <img src={callDonor.avatar || `https://i.pravatar.cc/150?u=${callDonor.uid || callDonor.id}`} alt={callDonor.name} className="w-full h-full object-cover rounded-2xl" />
                </div>
                
                <div>
                  <h3 className="text-2xl font-bold text-slate-900">{callDonor.name}</h3>
                  <div className="flex items-center justify-center gap-2 mt-1">
                    <span className="px-2 py-0.5 bg-brand/5 text-brand text-[10px] font-bold rounded-lg uppercase tracking-wider">{callDonor.bloodGroup} Group</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-500 text-sm font-medium">{callDonor.upazila}, {callDonor.district}</span>
                  </div>
                </div>

                <div className="w-full space-y-3 font-bengali">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t.phone_number}</p>
                  <button 
                    onClick={() => handleCopyPhone(callDonor.phone)}
                    className="w-full bg-slate-50 hover:bg-slate-100 p-5 rounded-2xl flex items-center justify-between group transition-all relative overflow-hidden"
                  >
                    <span className="text-2xl font-mono font-bold text-slate-800 tracking-wider">
                      {callDonor.phone || '01XXXXXXXXX'}
                    </span>
                    <div className={`p-2 rounded-xl transition-all ${copied ? 'bg-green-500 text-white' : 'bg-white text-slate-400 group-hover:text-brand'}`}>
                      {copied ? <CheckCircle2 size={20} /> : <Droplets size={20} />}
                    </div>
                    {copied && (
                      <div className="absolute inset-0 bg-green-500/10 animate-pulse pointer-events-none" />
                    )}
                  </button>
                  <p className="text-[10px] text-slate-400 font-medium">Click the number to copy</p>
                </div>

                <div className="grid grid-cols-2 gap-3 w-full">
                  <a 
                    href={`tel:${callDonor.phone}`}
                    className="flex items-center justify-center gap-2 bg-brand text-white py-4 rounded-2xl font-bold hover:shadow-lg hover:shadow-brand/20 transition-all active:scale-95"
                  >
                    <Phone size={18} />
                    <span>{t.call_now}</span>
                  </a>
                  <button 
                    onClick={() => setCallDonor(null)}
                    className="flex items-center justify-center bg-slate-100 text-slate-600 py-4 rounded-2xl font-bold hover:bg-slate-200 transition-all active:scale-95"
                  >
                    {language === 'en' ? 'Dismiss' : 'বন্ধ করুন'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LoginView() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand/5 rounded-full blur-[100px] -mr-64 -mt-64"></div>
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-brand/5 rounded-full blur-[100px] -ml-40 -mb-40"></div>
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full glass-card p-8 lg:p-12 text-center relative z-10"
      >
        <div className="w-20 h-20 bg-brand rounded-2xl flex items-center justify-center text-white mx-auto mb-8 shadow-2xl shadow-brand/20">
          <Heart size={40} fill="currentColor" />
        </div>
        
        <h1 className="text-3xl font-black text-slate-900 mb-4 tracking-tight">LifeLine <span className="text-brand">BD</span></h1>
        <p className="text-slate-600 mb-10 text-lg">Connect. Donate. Save Lives. Join the largest blood donation network in Bangladesh.</p>
        
        <button 
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-4 bg-white border-2 border-slate-200 text-slate-700 py-4 px-6 rounded-2xl font-bold hover:bg-slate-50 hover:border-brand/20 hover:text-brand transition-all group active:scale-[0.98]"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6" />
          <span>Sign in with Google</span>
        </button>
        
        <p className="mt-8 text-xs text-slate-400 font-medium tracking-wide leading-relaxed">
          By signing in, you agree to our Terms of Service and Privacy Policy aimed at saving lives in Bangladesh.
        </p>
      </motion.div>
    </div>
  );
}

function NavLink({ children, active, onClick }: { children: React.ReactNode, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
        active ? 'bg-brand/10 text-brand' : 'text-slate-600 hover:text-brand hover:bg-slate-100'
      }`}
    >
      {children}
    </button>
  );
}

function MobileNavItem({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 transition-all ${
        active ? 'text-brand' : 'text-slate-400'
      }`}
    >
      <div className={`p-2 rounded-xl transition-all ${active ? 'bg-brand/10' : ''}`}>
        {icon}
      </div>
      <span className="text-[10px] font-medium uppercase tracking-wider">{label}</span>
      {active && (
        <motion.div 
          layoutId="activeTabMobile"
          className="absolute -bottom-1 w-1 h-1 bg-brand rounded-full"
        />
      )}
    </button>
  );
}

function HomeSection({ onExplore, t, user, userProfile, language }: { onExplore: () => void, t: any, user: any, userProfile: any, language: string }) {
  const [posts, setPosts] = useState<any[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedPosts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPosts(fetchedPosts);
      setPostsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="relative rounded-[2.5rem] overflow-hidden bg-slate-900 min-h-[400px] flex flex-col justify-center px-8 lg:px-16 py-12">
        <div className="absolute inset-0 opacity-40">
           <img 
            src="https://images.unsplash.com/photo-1615461066841-6116ecaaba7f?auto=format&fit=crop&q=80&w=2000" 
            alt="Hero background" 
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/60 to-transparent"></div>
        </div>
        
        <div className="relative z-10 max-w-2xl space-y-6">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 bg-brand/20 backdrop-blur-md rounded-full border border-brand/30 text-brand text-xs font-semibold uppercase tracking-wider"
          >
            <Zap size={14} className="fill-brand" />
            Urgent Needs in Bangladesh
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl lg:text-6xl font-bold text-white leading-[1.1]"
          >
            {t.hero_title.split(',')[0]}, <br />
            <span className="text-brand">{t.hero_title.split(',')[1]}</span>
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-slate-300 text-lg lg:text-xl max-w-lg"
          >
            {t.hero_subtitle}
          </motion.p>
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="flex flex-wrap gap-4 pt-4"
          >
            <button 
              onClick={onExplore}
              className="bg-brand text-white px-8 py-4 rounded-2xl font-bold text-lg hover:bg-brand/90 transition-all flex items-center gap-2 group shadow-xl shadow-brand/20"
            >
              {t.find_hero} <ChevronRight className="group-hover:translate-x-1 transition-transform" />
            </button>
            <button className="bg-white/10 backdrop-blur-md text-white border border-white/20 px-8 py-4 rounded-2xl font-bold text-lg hover:bg-white/20 transition-all">
              {t.become_hero}
            </button>
          </motion.div>
        </div>
      </section>

      {/* Social Feed Section */}
      <section className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-black text-slate-900">{language === 'en' ? 'Community Feed' : 'কমিউনিটি ফিড'}</h2>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              Live Updates
            </div>
          </div>

          <CreatePost user={user} userProfile={userProfile} language={language} />

          {postsLoading ? (
            <div className="space-y-6">
              {[1, 2].map(i => (
                <div key={i} className="bg-white p-6 rounded-[2.5rem] border border-slate-100 animate-pulse space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-100 rounded-2xl"></div>
                    <div className="space-y-2">
                      <div className="w-32 h-4 bg-slate-100 rounded-full"></div>
                      <div className="w-20 h-2 bg-slate-100 rounded-full"></div>
                    </div>
                  </div>
                  <div className="w-full h-24 bg-slate-50 rounded-3xl"></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {posts.map(post => (
                <PostCard key={post.id} post={post} user={user} language={language} />
              ))}
              {posts.length === 0 && (
                <div className="bg-white p-12 rounded-[2.5rem] border border-slate-100 text-center space-y-4">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-300">
                    <MessageSquare size={40} />
                  </div>
                  <p className="text-slate-500 font-bold uppercase tracking-widest text-sm">No posts yet</p>
                  <p className="text-xs text-slate-400">Be the first to share your donation story!</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 gap-4">
            <StatCard icon={<Heart className="text-brand" fill="currentColor" />} label={t.verified_donors} value="12.4k+" />
            <StatCard icon={<Droplets className="text-blue-500" />} label={t.total_donations} value="45.2k" />
          </div>

          <div className="bg-brand/5 rounded-[2rem] p-8 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-64 h-64 bg-brand/10 rounded-full blur-3xl -mr-32 -mt-32"></div>
            <div className="relative z-10 space-y-6">
              <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center shadow-lg transform group-hover:rotate-6 transition-transform">
                <Award size={32} className="text-brand" />
              </div>
              <h3 className="text-xl font-black text-slate-900">Government Benefits</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Donors who have donated more than 3 times are eligible for special government recognized "Life Saver" status.
              </p>
              <button className="text-brand font-bold text-sm flex items-center gap-2 group">
                Learn More <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Info Section */}
      <section className="grid lg:grid-cols-2 gap-8 items-center bg-white p-8 lg:p-12 rounded-[2.5rem] border border-slate-100">
        <div className="space-y-6">
          <h2 className="text-3xl font-bold text-slate-900 leading-tight">
            Why be a part of <span className="text-brand">LifeLine BD?</span>
          </h2>
          <div className="space-y-4">
            <InfoItem 
              icon={<Zap className="text-brand" />} 
              title="Real-time Alerts" 
              description="Get notified immediately when someone in your locality needs blood matching your type."
            />
            <InfoItem 
              icon={<Award className="text-brand" />} 
              title="Reward System" 
              description="Earn points and badges for every donation. Get exclusive discounts on public transport and hotels."
            />
            <InfoItem 
              icon={<Search className="text-brand" />} 
              title="Fast Directory" 
              description="Find donors by location and blood group in seconds. Direct call access for emergency."
            />
          </div>
        </div>
        <div className="relative rounded-[2rem] overflow-hidden aspect-video">
           <img 
            src="https://images.unsplash.com/photo-1542884748-2b87b36c6b90?auto=format&fit=crop&q=80&w=1200" 
            alt="Blood donation" 
            className="w-full h-full object-cover"
          />
        </div>
      </section>
    </div>
  );
}

function CreatePost({ user, userProfile, language }: { user: any, userProfile: any, language: string }) {
  const [content, setContent] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500000) {
        alert(language === 'en' ? "Image too large (max 500KB)" : "ছবিটি অনেক বড় (সর্বোচ্চ ৫০০কেবি)");
        return;
      }
      const reader = new FileReader();
      setUploading(true);
      reader.onloadend = () => {
        setImage(reader.result as string);
        setUploading(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePost = async () => {
    if (!content.trim() && !image) return;
    
    if (!user || user.isGuest) {
      alert(language === 'en' ? "Please login with Google to share your post with the community." : "কমিউনিটির সাথে পোস্ট শেয়ার করতে গুগল দিয়ে লগইন করুন।");
      return;
    }

    setPosting(true);
    try {
      const postData = {
        authorId: user.uid,
        authorName: userProfile?.name || user.displayName || 'Anonymous Hero',
        authorAvatar: userProfile?.avatar || user.photoURL || `https://i.pravatar.cc/150?u=${user.uid}`,
        authorBloodGroup: userProfile?.bloodGroup || '??',
        content: content.trim(),
        image,
        likes: [],
        commentCount: 0,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'posts'), postData);
      setContent('');
      setImage(null);
    } catch (error) {
      console.error("Error creating post:", error);
      alert("Failed to share post. Please check your internet connection.");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-4">
      <div className="flex gap-4">
        <div className="w-12 h-12 rounded-2xl overflow-hidden shrink-0 mt-1">
          <img 
            src={userProfile?.avatar || user?.photoURL || `https://i.pravatar.cc/150?u=${user?.uid}`} 
            alt="Author" 
            className="w-full h-full object-cover" 
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="flex-1 space-y-4">
          <textarea 
            placeholder={language === 'en' ? "Share your donation story..." : "আপনার রক্তদানের গল্প শেয়ার করুন..."}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full bg-slate-50 border-none rounded-3xl p-5 text-sm font-medium focus:ring-2 focus:ring-brand/20 outline-none resize-none transition-all min-h-[100px]"
          />
          
          {image && (
            <div className="relative rounded-3xl overflow-hidden group">
              <img src={image} alt="Upload preview" className="w-full max-h-[300px] object-cover" />
              <button 
                onClick={() => setImage(null)}
                className="absolute top-4 right-4 p-2 bg-slate-900/60 text-white rounded-full hover:bg-slate-900 transition-all backdrop-blur-sm"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-slate-500 hover:text-brand cursor-pointer transition-colors px-4 py-2 hover:bg-brand/5 rounded-xl font-bold text-xs uppercase tracking-widest">
              <ImageIcon size={18} />
              <span>{language === 'en' ? 'Add Photo' : 'ছবি যোগ করুন'}</span>
              <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} disabled={uploading} />
            </label>

            <button 
              onClick={handlePost}
              disabled={posting || uploading || (!content.trim() && !image)}
              className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-brand transition-all disabled:opacity-50 shadow-lg shadow-slate-200 flex items-center gap-2"
            >
              {posting ? (
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
              ) : (
                <><Send size={16} /> {language === 'en' ? 'Share' : 'শেয়ার'}</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PostCard({ post, user, language }: { post: any, user: any, language: string, key?: any }) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState<any[]>([]);
  const isLiked = user && post.likes?.includes(user.uid);

  useEffect(() => {
    if (showComments) {
      const q = query(collection(db, 'posts', post.id, 'comments'), orderBy('createdAt', 'asc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      });
      return () => unsubscribe();
    }
  }, [showComments, post.id]);

  const handleLike = async () => {
    if (!user) {
      alert("Login to like posts");
      return;
    }
    const postRef = doc(db, 'posts', post.id);
    try {
      if (isLiked) {
        await updateDoc(postRef, {
          likes: arrayRemove(user.uid)
        });
      } else {
        await updateDoc(postRef, {
          likes: arrayUnion(user.uid)
        });
      }
    } catch (error) {
      console.error("Error liking post:", error);
    }
  };

  const handleComment = async () => {
    if (!commentText.trim() || !user) return;
    try {
      await addDoc(collection(db, 'posts', post.id, 'comments'), {
        authorId: user.uid,
        authorName: user.displayName || 'Anonymous',
        authorAvatar: user.photoURL || `https://i.pravatar.cc/150?u=${user.uid}`,
        text: commentText.trim(),
        createdAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'posts', post.id), {
        commentCount: increment(1)
      });
      setCommentText('');
    } catch (error) {
      console.error("Error commenting:", error);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden"
    >
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl overflow-hidden ring-4 ring-slate-50">
              <img src={post.authorAvatar} alt={post.authorName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 flex items-center gap-2">
                {post.authorName}
                <span className="px-2 py-0.5 bg-brand/5 text-brand text-[8px] font-black rounded-lg uppercase tracking-wider">{post.authorBloodGroup}</span>
              </h4>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1">
                <Clock size={10} /> {post.createdAt ? new Date(post.createdAt.seconds * 1000).toLocaleDateString() : 'Just now'}
              </p>
            </div>
          </div>
        </div>

        <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">{post.content}</p>

        {post.image && (
          <div className="rounded-3xl overflow-hidden border border-slate-50">
            <img src={post.image} alt="Post" className="w-full max-h-[500px] object-cover" />
          </div>
        )}

        <div className="flex items-center gap-6 pt-2">
          <button 
            onClick={handleLike}
            className={`flex items-center gap-2 font-bold text-xs uppercase tracking-widest transition-all ${isLiked ? 'text-brand' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <ThumbsUp size={18} fill={isLiked ? 'currentColor' : 'none'} />
            <span>{post.likes?.length || 0} {language === 'en' ? 'Likes' : 'লাইক'}</span>
          </button>
          <button 
            onClick={() => setShowComments(!showComments)}
            className="flex items-center gap-2 text-slate-400 hover:text-slate-600 font-bold text-xs uppercase tracking-widest transition-colors"
          >
            <MessageSquare size={18} />
            <span>{post.commentCount || 0} {language === 'en' ? 'Comments' : 'কমেন্ট'}</span>
          </button>
          <button 
            onClick={() => {
              if (navigator.share) {
                navigator.share({
                  title: post.authorName + "'s Post",
                  text: post.content,
                  url: window.location.href
                });
              } else {
                alert(language === 'en' ? "Sharing not supported in this browser." : "আপনার ব্রাউজারটি শেয়ারিং সাপোর্ট করে না।");
              }
            }}
            className="flex items-center gap-2 text-slate-400 hover:text-slate-600 font-bold text-xs uppercase tracking-widest transition-colors ml-auto"
          >
            <Share2 size={18} />
            <span>{language === 'en' ? 'Share' : 'শেয়ার'}</span>
          </button>
        </div>

        {showComments && (
          <div className="space-y-6 pt-6 border-t border-slate-50">
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-xl overflow-hidden shrink-0">
                <img src={user?.photoURL || `https://i.pravatar.cc/150?u=${user?.uid}`} alt="Me" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
              <div className="flex-1 relative">
                <input 
                  type="text"
                  placeholder={language === 'en' ? "Write a comment..." : "একটি কমেন্ট লিখুন..."}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleComment()}
                  className="w-full bg-slate-50 border-none rounded-2xl py-3 pl-4 pr-12 text-xs font-medium focus:ring-2 focus:ring-brand/20 outline-none"
                />
                <button 
                  onClick={handleComment}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-brand hover:bg-brand/10 rounded-xl transition-all"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>

            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {comments.map((comment: any) => (
                <div key={comment.id} className="flex gap-3 animate-in fade-in slide-in-from-left-2 transition-all">
                  <div className="w-8 h-8 rounded-xl overflow-hidden shrink-0 mt-1">
                    <img src={comment.authorAvatar} alt={comment.authorName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div className="flex-1 bg-slate-50 p-4 rounded-2xl rounded-tl-none">
                    <h5 className="font-bold text-[10px] text-slate-900 mb-1">{comment.authorName}</h5>
                    <p className="text-xs text-slate-600 leading-relaxed font-medium">{comment.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
  return (
    <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 flex flex-col gap-4">
      <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center">
        {icon}
      </div>
      <div>
        <div className="text-2xl lg:text-3xl font-bold text-slate-900">{value}</div>
        <div className="text-sm text-slate-500 font-medium">{label}</div>
      </div>
    </div>
  );
}

function InfoItem({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="flex gap-4">
      <div className="flex-shrink-0 w-12 h-12 bg-brand/10 rounded-2xl flex items-center justify-center">
        {icon}
      </div>
      <div>
        <h4 className="font-bold text-slate-900">{title}</h4>
        <p className="text-slate-600 text-sm leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

function DirectorySection({ 
  donors, searchQuery, setSearchQuery, upazilaQuery, setUpazilaQuery, selectedGroup, setSelectedGroup, selectedDistrict, setSelectedDistrict, t, setCallDonor 
}: { 
  donors: Donor[], searchQuery: string, setSearchQuery: (q: string) => void,
  upazilaQuery: string, setUpazilaQuery: (q: string) => void,
  selectedGroup: string | null, setSelectedGroup: (g: string | null) => void,
  selectedDistrict: string | null, setSelectedDistrict: (d: string | null) => void,
  t: any, setCallDonor: (d: Donor) => void
}) {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 bg-white p-6 lg:p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
        <div className="space-y-6 flex-1 w-full">
          <div>
            <h2 className="text-3xl font-bold text-slate-900">{t.find_a_hero}</h2>
            <p className="text-slate-500">{t.search_subtitle}</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors" size={20} />
              <input 
                type="text" 
                placeholder={t.name_phone}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-brand/20 transition-all outline-none"
              />
            </div>

            <div className="relative">
              <select 
                value={selectedGroup || ''}
                onChange={(e) => setSelectedGroup(e.target.value || null)}
                className="w-full appearance-none bg-slate-50 border-none rounded-2xl py-4 pl-4 pr-10 focus:ring-2 focus:ring-brand/20 transition-all outline-none font-medium"
              >
                <option value="">{t.blood_type}</option>
                {BLOOD_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <Droplets size={16} />
              </div>
            </div>

            <div className="relative">
              <select 
                value={selectedDistrict || ''}
                onChange={(e) => setSelectedDistrict(e.target.value || null)}
                className="w-full appearance-none bg-slate-50 border-none rounded-2xl py-4 pl-4 pr-10 focus:ring-2 focus:ring-brand/20 transition-all outline-none font-medium"
              >
                <option value="">{t.all_districts}</option>
                {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <MapPin size={16} />
              </div>
            </div>

            <div className="relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors" size={16} />
              <input 
                type="text" 
                placeholder={t.upazila_placeholder}
                value={upazilaQuery}
                onChange={(e) => setUpazilaQuery(e.target.value)}
                className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-10 pr-4 focus:ring-2 focus:ring-brand/20 transition-all outline-none font-medium"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {donors.length > 0 ? (
          donors.map((donor, idx) => (
            <motion.div 
              key={donor.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-md transition-all group overflow-hidden relative"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <img src={donor.avatar || `https://i.pravatar.cc/150?u=${donor.id}`} alt={donor.name} className="w-16 h-16 rounded-2xl object-cover ring-4 ring-slate-50" referrerPolicy="no-referrer" />
                    {donor.isAvailable && (
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full"></div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 group-hover:text-brand transition-colors line-clamp-1">{donor.name}</h3>
                    <div className="flex items-center gap-1 text-slate-500 text-xs font-medium truncate">
                      <MapPin size={12} /> {donor.upazila || '--'}, {donor.district || '--'}
                    </div>
                  </div>
                </div>
                <div className={`px-4 py-2 rounded-xl border-2 font-black text-lg shrink-0 ${
                  donor.isAvailable ? 'bg-brand/5 border-brand/20 text-brand' : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}>
                  {donor.bloodGroup}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100/50">
                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1">{t.last_donated}</div>
                  <div className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Calendar size={12} /> {donor.lastDonation || 'N/A'}
                  </div>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100/50">
                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1">{t.leaderboard === 'Leaderboard' ? 'Points' : 'পয়েন্ট'}</div>
                  <div className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Zap size={12} fill="currentColor" className="text-yellow-500" /> {donor.points || 0} XP
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => setCallDonor(donor)}
                  className="flex-1 bg-slate-900 text-white py-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-brand hover:shadow-lg hover:shadow-brand/20 transition-all active:scale-95 duration-300"
                >
                  <Phone size={16} /> {t.call_now}
                </button>
                <div className="w-14 h-14 flex items-center justify-center bg-slate-100 rounded-xl text-slate-500 hover:text-brand hover:bg-brand/10 transition-all cursor-default">
                  <Droplets size={20} />
                </div>
              </div>
            </motion.div>
          ))
        ) : (
          <div className="col-span-full py-20 text-center space-y-4">
            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
              <Search size={32} />
            </div>
            <h3 className="text-xl font-bold text-slate-900">{t.language === 'en' ? 'No heroes found' : 'কোনো দাতা পাওয়া যায়নি'}</h3>
            <p className="text-slate-500">{t.language === 'en' ? 'Try adjusting your filters or search query.' : 'অনুগ্রহ করে ফিল্টার পরিবর্তন করে দেখুন।'}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function LeaderboardSection({ donors, t }: { donors: Donor[], t: any }) {
  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center space-y-4">
        <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto text-yellow-600 shadow-xl shadow-yellow-200">
          <Trophy size={40} fill="currentColor" />
        </div>
        <h2 className="text-4xl font-bold text-slate-900 tracking-tight">{t.leaderboard}</h2>
        <p className="text-slate-500 text-lg">{t.top_life_savers}</p>
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
          <span className="font-bold uppercase tracking-wider text-xs text-slate-400">{t.rank} & {t.donor}</span>
          <span className="font-bold uppercase tracking-wider text-xs text-slate-400">{t.points} {(t.leaderboard === 'Leaderboard' ? 'Accumulated' : 'সংগ্রহ করেছেন')}</span>
        </div>
        <div className="divide-y divide-slate-50">
          {donors.slice(0, 10).map((donor, idx) => (
            <motion.div 
              key={donor.uid || donor.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="p-6 flex items-center justify-between hover:bg-slate-50/50 transition-colors group"
            >
              <div className="flex items-center gap-6">
                <span className={`w-10 text-xl font-black ${idx < 3 ? 'text-brand' : 'text-slate-300'}`}>#{idx + 1}</span>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <img src={donor.avatar || `https://i.pravatar.cc/150?u=${donor.uid || donor.id}`} alt={donor.name} className="w-12 h-12 rounded-xl object-cover" />
                    {idx === 0 && (
                      <div className="absolute -top-2 -right-2 bg-yellow-400 text-white p-1 rounded-lg">
                        <Award size={12} />
                      </div>
                    )}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 line-clamp-1">{donor.name}</h4>
                    <p className="text-xs text-slate-500 font-medium">{donor.bloodGroup} Group • {donor.upazila}, {donor.district}</p>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xl font-black text-slate-900 group-hover:text-brand transition-colors">{donor.points || 0}</span>
                <span className="ml-1 text-xs font-bold text-slate-400 uppercase tracking-widest">XP</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
function ProfileSection({ user, userProfile, t, language, setLanguage, onSave }: { user: any, userProfile: any, t: any, language: 'en' | 'bn', setLanguage: (l: 'en' | 'bn') => void, onSave: () => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<'info' | 'settings' | 'id-card' | 'history'>('info');
  const [formData, setFormData] = useState({
    name: userProfile?.name || user?.displayName || 'Anonymous Hero',
    phone: userProfile?.phone || '',
    bloodGroup: userProfile?.bloodGroup || '',
    district: userProfile?.district || '',
    upazila: userProfile?.upazila || '',
    nid: userProfile?.nid || '',
    dob: userProfile?.dob || '',
    avatar: userProfile?.avatar || user?.photoURL || '',
    isAvailable: userProfile?.isAvailable ?? true,
  });
  
  const [showReportModal, setShowReportModal] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [donationForm, setDonationForm] = useState({
    date: new Date().toISOString().split('T')[0],
    hospital: '',
    receiverName: '',
    notes: ''
  });

  const lastDonationDate = userProfile?.lastDonationDate ? new Date(userProfile.lastDonationDate) : null;
  const nextEligibleDate = lastDonationDate ? new Date(lastDonationDate.getTime() + 90 * 24 * 60 * 60 * 1000) : null;
  const isEligibleToDonate = !nextEligibleDate || new Date() >= nextEligibleDate;

  const handleReportDonation = async () => {
    if (!user || reporting) return;
    if (!isEligibleToDonate) {
      const daysLeft = Math.ceil((nextEligibleDate!.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      alert(language === 'en' 
        ? `You can report another donation in ${daysLeft} days.` 
        : `আপনি আরও ${daysLeft} দিন পর নতুন ডোনেশন রিপোর্ট করতে পারবেন।`);
      return;
    }

    if (!donationForm.hospital || !donationForm.receiverName) {
      alert(language === 'en' ? "Please fill all fields." : "সবগুলো ঘর পূরণ করুন।");
      return;
    }

    setReporting(true);
    try {
      const isGuest = !!user.isGuest;
      const newDonation = {
        ...donationForm,
        id: Math.random().toString(36).substr(2, 9),
        reportedAt: new Date().toISOString()
      };

      const updatedHistory = [newDonation, ...(userProfile.donationHistory || [])];
      const updatedData = {
        points: (userProfile.points || 0) + 100, // Increased reward for high-value action
        totalDonations: (userProfile.totalDonations || 0) + 1,
        lastDonationDate: donationForm.date,
        donationHistory: updatedHistory,
        updatedAt: isGuest ? new Date().toISOString() : serverTimestamp()
      };

      if (isGuest) {
        const guestData = { ...user, ...userProfile, ...updatedData };
        localStorage.setItem('lifeline_guest_profile', JSON.stringify(guestData));
        alert(language === 'en' ? "Donation recorded locally!" : "ডোনেশন লোকালি সেভ হয়েছে!");
        window.location.reload();
      } else {
        await setDoc(doc(db, 'users', user.uid), updatedData, { merge: true });
        alert(language === 'en' ? "Donation recorded and 100 points added!" : "ডোনেশন সেভ হয়েছে এবং ১০০ পয়েন্ট যোগ হয়েছে!");
      }
      setShowReportModal(false);
    } catch (error) {
      console.error("Error reporting donation:", error);
      alert(language === 'en' ? "Failed to record donation." : "ডোনেশন সেভ করতে সমস্যা হয়েছে।");
    } finally {
      setReporting(false);
    }
  };

  const [saving, setSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (userProfile && !isEditing) {
      setFormData({
        name: userProfile.name,
        phone: userProfile.phone || '',
        bloodGroup: userProfile.bloodGroup || '',
        district: userProfile.district || '',
        upazila: userProfile.upazila || '',
        nid: userProfile.nid || '',
        dob: userProfile.dob || '',
        avatar: userProfile.avatar || '',
        isAvailable: userProfile.isAvailable ?? true,
      });
    }
  }, [userProfile]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    
    // Check if user is guest or firebase user
    const isGuest = !!user.isGuest;

    const dataToSave: any = {
      ...formData,
      points: userProfile?.points ?? 0,
      updatedAt: isGuest ? new Date().toISOString() : serverTimestamp(),
    };

    if (!userProfile) {
      dataToSave.createdAt = isGuest ? new Date().toISOString() : serverTimestamp();
      dataToSave.points = 0;
      dataToSave.totalDonations = 0;
      dataToSave.uid = user.uid;
    }

    try {
      if (isGuest) {
        // Save to localStorage
        const guestData = { ...user, ...dataToSave };
        localStorage.setItem('lifeline_guest_profile', JSON.stringify(guestData));
        // Force a page reload or state update would be better, 
        // but for now we just show success and trust the local state
        alert(language === 'en' ? "Guest profile saved locally!" : "গেস্ট প্রোফাইল লোকালি সেভ হয়েছে!");
        window.location.reload(); // Quick way to sync all state
      } else {
        await setDoc(doc(db, 'users', user.uid), dataToSave, { merge: true });
        alert(language === 'en' ? "Profile updated successfully!" : "প্রোফাইল সফলভাবে আপডেট করা হয়েছে!");
      }
      setIsEditing(false);
      if (onSave) onSave();
    } catch (error: any) {
      console.error("Error updating profile:", error);
      let errorMessage = language === 'en' ? "Failed to save profile." : "প্রোফাইল সংরক্ষণ করতে ব্যর্থ হয়েছে।";
      
      if (error?.code === 'permission-denied') {
        errorMessage = language === 'en' ? "Permission Denied: You are not allowed to update this profile." : "অনুমতি অস্বীকার: আপনি এই প্রোফাইলটি আপডেট করার অনুমতি পাননি।";
      } else if (error?.message?.includes('exceeds the maximum allowed size')) {
        errorMessage = language === 'en' ? "Image size too large for database. Please select a much smaller profile photo." : "ডেটাবেস সীমার জন্য ছবির আকার অনেক বড়। অনুগ্রহ করে আরও ছোট সাইজের ছবি নির্বাচন করুন।";
      } else if (error?.message) {
        errorMessage += ` (${error.message})`;
      }
      
      alert(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 204800) { 
        alert(language === 'en' ? "Image too large. Please select an image under 200KB for better performance." : "ছবিটি অনেক বড়। ভাল পারফরম্যান্সের জন্য ২০০কেবি এর চেয়ে ছোট ছবি নির্বাচন করুন।");
        return;
      }
      const reader = new FileReader();
      setIsUploading(true);
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, avatar: reader.result as string }));
        setIsUploading(false);
      };
      reader.onerror = () => {
        setIsUploading(false);
        alert(language === 'en' ? "Failed to read image file." : "ছবিটি পড়তে ব্যর্থ হয়েছে।");
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Settings Tab Switcher */}
      <div className="flex bg-slate-100 p-1.5 rounded-2xl max-w-fit mx-auto lg:mx-0 flex-wrap justify-center mb-10 ring-1 ring-slate-200 shadow-inner">
        <button 
          onClick={() => setActiveSettingsTab('info')}
          className={`px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-300 ${activeSettingsTab === 'info' ? 'bg-white text-slate-900 shadow-xl scale-105 z-10' : 'text-slate-400 hover:text-slate-600 hover:bg-white/50'}`}
        >
          {t.my_profile}
        </button>
        <button 
          onClick={() => setActiveSettingsTab('id-card')}
          className={`px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-300 ${activeSettingsTab === 'id-card' ? 'bg-white text-slate-900 shadow-xl scale-105 z-10' : 'text-slate-400 hover:text-slate-600 hover:bg-white/50'}`}
        >
          {language === 'en' ? 'Digital ID' : 'ডিজিটাল আইডি'}
        </button>
        <button 
          onClick={() => setActiveSettingsTab('history')}
          className={`px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-300 ${activeSettingsTab === 'history' ? 'bg-white text-slate-900 shadow-xl scale-105 z-10' : 'text-slate-400 hover:text-slate-600 hover:bg-white/50'}`}
        >
          {language === 'en' ? 'History' : 'ইতিহাস'}
        </button>
        <button 
          onClick={() => setActiveSettingsTab('settings')}
          className={`px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-300 ${activeSettingsTab === 'settings' ? 'bg-white text-slate-900 shadow-xl scale-105 z-10' : 'text-slate-400 hover:text-slate-600 hover:bg-white/50'}`}
        >
          {t.settings}
        </button>
      </div>
      
      {/* Cloud Sync Info for Guests */}
      {user?.isGuest && (
        <div className="bg-brand/5 border border-brand/10 p-4 rounded-2xl flex items-start gap-4 transition-all hover:bg-brand/10 mb-8 max-w-4xl mx-auto">
          <div className="bg-brand/10 p-2 rounded-xl text-brand shrink-0">
            <Cloud size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 mb-1">
              {language === 'en' ? 'Profile is Local-Only' : 'প্রোফাইলটি লোকাল-অনলি'}
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              {language === 'en' 
                ? 'Your profile is currently saved only in your browser. Login to synchronize it with the global donor directory so others can find you.' 
                : 'আপনার প্রোফাইলটি বর্তমানে শুধুমাত্র আপনার ব্রাউজারে সংরক্ষিত আছে। গ্লোবাল ডিরেক্টরিতে আপনার তথ্য দৃশ্যমান করতে লগইন করুন।'}
            </p>
          </div>
        </div>
      )}

      {activeSettingsTab === 'info' ? (
        <div className="space-y-8">
          <div className="bg-white p-8 lg:p-12 rounded-[2.5rem] shadow-sm border border-slate-100 flex flex-col lg:flex-row gap-8 items-center lg:items-start text-center lg:text-left relative overflow-hidden">
            {!isEditing && (
              <button 
                onClick={() => setIsEditing(true)}
                className="absolute top-8 right-8 p-3 bg-slate-50 text-slate-500 hover:text-brand hover:bg-brand/10 rounded-2xl transition-all shadow-sm"
              >
                <Edit2 size={20} />
              </button>
            )}
            
            <div className="relative group shrink-0">
              <div className="w-32 h-32 lg:w-40 lg:h-40 rounded-3xl overflow-hidden ring-8 ring-brand/5 shadow-2xl relative group">
                <img 
                  src={formData.avatar || user?.photoURL || `https://i.pravatar.cc/300?u=${user?.uid}`} 
                  alt="Me" 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                  referrerPolicy="no-referrer" 
                />
                {isEditing && (
                  <label className="absolute inset-0 bg-black/40 flex items-center justify-center cursor-pointer opacity-100 transition-opacity">
                    <div className="flex flex-col items-center text-white text-center p-2">
                      {isUploading ? (
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-white border-t-transparent" />
                      ) : (
                        <Camera size={24} className="animate-bounce" />
                      )}
                      <span className="text-[10px] font-bold uppercase mt-1">{isUploading ? (language === 'en' ? 'Processing...' : 'প্রসেসিং...') : t.change_photo}</span>
                    </div>
                    <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} disabled={isUploading} />
                  </label>
                )}
              </div>
              <div className={`absolute -bottom-2 -right-2 w-10 h-10 rounded-xl flex items-center justify-center shadow-lg border-4 border-white ${
                formData.isAvailable ? 'bg-green-500' : 'bg-slate-400'
              }`}>
                <CheckCircle2 size={18} className="text-white" />
              </div>
            </div>
            
            <div className="flex-1 space-y-4 w-full">
              {isEditing ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{t.full_name}</label>
                    <input 
                      type="text" 
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-brand/20 outline-none font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{t.phone_number}</label>
                    <input 
                      type="tel" 
                      value={formData.phone}
                      onChange={(e) => setFormData({...formData, phone: e.target.value})}
                      placeholder="e.g. 01700000000"
                      className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-brand/20 outline-none font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{language === 'en' ? 'NID Number' : 'এনআইডি নম্বর'}</label>
                    <input 
                      type="text" 
                      value={formData.nid}
                      onChange={(e) => setFormData({...formData, nid: e.target.value})}
                      placeholder="1234567890"
                      className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-brand/20 outline-none font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{language === 'en' ? 'Date of Birth' : 'জন্ম তারিখ'}</label>
                    <input 
                      type="date" 
                      value={formData.dob}
                      onChange={(e) => setFormData({...formData, dob: e.target.value})}
                      className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-brand/20 outline-none font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{t.blood_type}</label>
                    <select 
                      value={formData.bloodGroup}
                      onChange={(e) => setFormData({...formData, bloodGroup: e.target.value})}
                      className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-brand/20 outline-none font-medium"
                    >
                      <option value="">{t.select_group}</option>
                      {BLOOD_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{t.district}</label>
                    <select 
                      value={formData.district}
                      onChange={(e) => setFormData({...formData, district: e.target.value})}
                      className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-brand/20 outline-none font-medium"
                    >
                      <option value="">{t.all_districts}</option>
                      {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{t.upazila_placeholder}</label>
                    <input 
                      type="text" 
                      value={formData.upazila}
                      onChange={(e) => setFormData({...formData, upazila: e.target.value})}
                      placeholder="e.g. Bashundhara"
                      className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-brand/20 outline-none font-medium"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center justify-between bg-slate-50 p-4 rounded-xl mt-2">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${formData.isAvailable ? 'bg-green-100 text-green-600' : 'bg-slate-200 text-slate-500'}`}>
                        <Calendar size={20} />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{t.available_donation}</h4>
                        <p className="text-[10px] text-slate-500 font-medium">Turn off if you cannot donate now</p>
                      </div>
                    </div>
                    <ToggleItem label="" active={formData.isAvailable} onClick={() => setFormData({...formData, isAvailable: !formData.isAvailable})} />
                  </div>
                  
                  <div className="md:col-span-2 flex gap-3 mt-6">
                    <button 
                      onClick={handleSave}
                      disabled={saving || isUploading}
                      className="flex-1 bg-slate-900 text-white p-4 rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 disabled:opacity-50"
                    >
                      {saving || isUploading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                          {language === 'en' ? 'Saving...' : 'সংরক্ষণ হচ্ছে...'}
                        </>
                      ) : (
                        <><Save size={18} /> {t.save_profile}</>
                      )}
                    </button>
                    <button 
                      onClick={() => {
                        setIsEditing(false);
                        if (userProfile) {
                          setFormData({
                            name: userProfile.name,
                            phone: userProfile.phone || '',
                            bloodGroup: userProfile.bloodGroup || '',
                            district: userProfile.district || '',
                            upazila: userProfile.upazila || '',
                            nid: userProfile.nid || '',
                            dob: userProfile.dob || '',
                            avatar: userProfile.avatar || '',
                            isAvailable: userProfile.isAvailable ?? true,
                          });
                        }
                      }}
                      disabled={saving || isUploading}
                      className="bg-slate-100 text-slate-500 px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-200 transition-all disabled:opacity-50"
                    >
                      {t.dismiss}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <h2 className="text-4xl font-black text-slate-900 tracking-tight text-center lg:text-left">{userProfile?.name || user?.displayName}</h2>
                    <p className="text-slate-500 font-medium text-center lg:text-left">
                      {userProfile?.upazila ? `${userProfile.upazila}, ` : ''}
                      {userProfile?.district || (language === 'en' ? 'Location not set' : 'ঠিকানা দেয়া হয়নি')} • {t.member_since} {userProfile?.createdAt ? new Date(userProfile.createdAt.seconds * 1000).getFullYear() : (language === 'en' ? '2024' : '২০২৪')}
                    </p>
                  </div>
                  
                  <div className="flex flex-wrap justify-center lg:justify-start gap-3">
                     <span className="px-5 py-2 bg-brand text-white rounded-full font-bold text-sm tracking-tight shadow-lg shadow-brand/20 flex items-center gap-2">
                       {t.blood_type}: {userProfile?.bloodGroup || '??'}
                     </span>
                     <span className="px-5 py-2 bg-slate-900 text-white rounded-full font-bold text-sm tracking-tight flex items-center gap-2">
                       <Zap size={14} fill="currentColor" className="text-yellow-500" /> {userProfile?.points || 0} XP
                     </span>
                     <span className="px-5 py-2 bg-slate-100 text-slate-700 rounded-full font-bold text-sm tracking-tight flex items-center gap-2">
                       <Droplets size={14} className="text-brand" /> {userProfile?.totalDonations || 0} {t.total_donations}
                     </span>
                     <button 
                       onClick={() => setShowReportModal(true)}
                       className="px-5 py-2 bg-green-50 text-green-700 border border-green-100 rounded-full font-bold text-sm tracking-tight flex items-center gap-2 hover:bg-green-100 transition-all"
                     >
                       <Plus size={14} /> {language === 'en' ? 'Record Donation' : 'ডোনেশন রিপোর্ট করুন'}
                     </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
               <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-2xl flex items-center justify-center">
                 <Calendar size={24} />
               </div>
               <div>
                  <h4 className="text-sm font-bold text-slate-400 capitalize">{language === 'en' ? 'Last Donation' : 'শেষ কবে রক্ত দিয়েছেন'}</h4>
                  <p className="text-xl font-black text-slate-900">{userProfile?.lastDonationDate || 'N/A'}</p>
               </div>
            </div>
            <div className={`bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4 ${!isEligibleToDonate ? 'opacity-60' : ''}`}>
               <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isEligibleToDonate ? 'bg-green-50 text-green-500' : 'bg-orange-50 text-orange-500'}`}>
                 <Heart size={24} fill={isEligibleToDonate ? 'currentColor' : 'none'} />
               </div>
               <div>
                  <h4 className="text-sm font-bold text-slate-400 capitalize">{language === 'en' ? 'Donation Status' : 'বর্তমান অবস্থা'}</h4>
                  <p className="text-xl font-black text-slate-900">{isEligibleToDonate ? (language === 'en' ? 'Ready to Donate' : 'রক্ত দিতে পারবেন') : (language === 'en' ? 'Resting Period' : 'এখন দিতে পারবেন না')}</p>
                  {!isEligibleToDonate && nextEligibleDate && (
                    <p className="text-[10px] font-bold text-orange-500 uppercase mt-1">Available from: {nextEligibleDate.toLocaleDateString()}</p>
                  )}
               </div>
            </div>
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
               <div className="w-12 h-12 bg-purple-50 text-purple-500 rounded-2xl flex items-center justify-center">
                 <Trophy size={24} />
               </div>
               <div>
                  <h4 className="text-sm font-bold text-slate-400 capitalize">{language === 'en' ? 'Donor Level' : 'ডোনার লেভেল'}</h4>
                  <p className="text-xl font-black text-slate-900">
                    {(userProfile?.totalDonations || 0) < 3 ? (language === 'en' ? 'Iron Donor' : 'আইরন') : 
                     (userProfile?.totalDonations || 0) < 10 ? (language === 'en' ? 'Bronze Donor' : 'ব্রোঞ্জ') : 
                     (userProfile?.totalDonations || 0) < 25 ? (language === 'en' ? 'Silver Donor' : 'সিলভার') : 
                     (language === 'en' ? 'Gold Donor' : 'গোল্ড')}
                  </p>
               </div>
            </div>
          </div>
        </div>
      ) : activeSettingsTab === 'history' ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
           <div className="flex items-center justify-between">
              <h3 className="text-2xl font-black text-slate-900">{language === 'en' ? 'Donation Records' : 'রক্তদানের ইতিহাস'}</h3>
              <button 
                onClick={() => setShowReportModal(true)}
                className="bg-slate-900 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-brand transition-all flex items-center gap-2"
              >
                <Plus size={16} /> {language === 'en' ? 'Add New' : 'নতুন যোগ করুন'}
              </button>
           </div>

           <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
             {userProfile?.donationHistory?.length > 0 ? (
               <div className="divide-y divide-slate-50">
                 {userProfile.donationHistory.map((item: any) => (
                   <div key={item.id} className="p-6 flex items-center justify-between hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center">
                          <Droplet size={20} className="text-brand" fill="currentColor" />
                        </div>
                        <div>
                           <h4 className="font-bold text-slate-900">{item.hospital}</h4>
                           <p className="text-xs text-slate-500 font-medium">Receiver: {item.receiverName} • Reported on {new Date(item.reportedAt).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="text-right">
                         <span className="block text-sm font-black text-slate-900">{item.date}</span>
                         <span className="text-[10px] font-bold text-green-500 uppercase tracking-widest flex items-center justify-end gap-1">
                           <CheckCircle2 size={10} /> {language === 'en' ? 'Verified' : 'ভেরিফাইড'}
                         </span>
                      </div>
                   </div>
                 ))}
               </div>
             ) : (
               <div className="p-20 text-center space-y-4">
                 <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200">
                   <Clock size={40} />
                 </div>
                 <p className="text-slate-400 font-bold uppercase tracking-widest text-sm">{language === 'en' ? 'No donations recorded yet' : 'কোন রেকর্ড পাওয়া যায়নি'}</p>
                 <p className="text-xs text-slate-400 max-w-xs mx-auto">Start recording your donations to earn XP and unlock special achievement cards.</p>
               </div>
             )}
           </div>
        </div>
      ) : activeSettingsTab === 'id-card' ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
          <div className="text-center space-y-2">
            <h3 className="text-3xl font-black text-slate-900">{language === 'en' ? 'Your Donor Achievement Card' : 'আপনার অ্যাচিভমেন্ট কার্ড'}</h3>
            <p className="text-slate-500 font-medium">
              {language === 'en' 
                ? 'Donate at least 3 times (150 XP) to unlock your downloadable ID card.' 
                : 'কমপক্ষে ৩ বার রক্ত দিন (১৫০ এক্সপি) আপনার আইডি কার্ড ডাউনলোড করার জন্য।'}
            </p>
          </div>

          <DonorIDCardView 
            userProfile={userProfile} 
            user={user} 
            language={language}
          />
        </div>
      ) : (
        <div className="bg-white p-8 lg:p-12 rounded-[2.5rem] shadow-sm border border-slate-100 space-y-8 animate-in fade-in slide-in-from-bottom-2">
          <div>
            <h3 className="text-2xl font-bold text-slate-900">{t.language_selection}</h3>
            <p className="text-slate-500 mt-1">Choose your preferred language for the application interface.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button 
              onClick={() => setLanguage('en')}
              className={`p-6 rounded-3xl border-2 transition-all flex items-center justify-between group ${language === 'en' ? 'border-brand bg-brand/5 ring-4 ring-brand/10' : 'border-slate-100 bg-slate-50 hover:border-slate-200'}`}
            >
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-xl ${language === 'en' ? 'bg-brand text-white' : 'bg-white text-slate-400'}`}>EN</div>
                <div className="text-left font-sans">
                  <p className="font-bold text-slate-900">English</p>
                  <p className="text-xs text-slate-500">Standard interface</p>
                </div>
              </div>
              {language === 'en' && <CheckCircle2 className="text-brand" size={24} />}
            </button>

            <button 
              onClick={() => setLanguage('bn')}
              className={`p-6 rounded-3xl border-2 transition-all flex items-center justify-between group ${language === 'bn' ? 'border-brand bg-brand/5 ring-4 ring-brand/10' : 'border-slate-100 bg-slate-50 hover:border-slate-200'}`}
            >
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-xl ${language === 'bn' ? 'bg-brand text-white' : 'bg-white text-slate-400'}`}>বাংলা</div>
                <div className="text-left font-bengali">
                  <p className="font-bold text-slate-900">বাংলা</p>
                  <p className="text-xs text-slate-500">মাতৃভাষায় অ্যাপ</p>
                </div>
              </div>
              {language === 'bn' && <CheckCircle2 className="text-brand" size={24} />}
            </button>
          </div>
        </div>
      )}

      {/* Donation Report Modal */}
      <AnimatePresence>
        {showReportModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowReportModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[3rem] shadow-2xl overflow-hidden"
            >
              <div className="bg-slate-900 p-8 text-white relative">
                <button 
                  onClick={() => setShowReportModal(false)}
                  className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
                <div className="w-12 h-12 bg-brand rounded-2xl flex items-center justify-center mb-4">
                  <Droplets size={24} fill="currentColor" />
                </div>
                <h3 className="text-2xl font-black">{language === 'en' ? 'Record Your Donation' : 'আপনার রক্তদান রেকর্ড করুন'}</h3>
                <p className="text-slate-400 text-sm font-medium mt-1">Record your contribution and earn 100 XP.</p>
              </div>

              <div className="p-8 space-y-6">
                {!isEligibleToDonate ? (
                  <div className="bg-orange-50 border border-orange-100 p-6 rounded-3xl text-center space-y-3">
                    <div className="w-12 h-12 bg-white text-orange-500 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
                      <Clock size={24} />
                    </div>
                    <div>
                      <h4 className="font-bold text-orange-900">{language === 'en' ? 'Resting Period' : 'এখন দিতে পারবেন না'}</h4>
                      <p className="text-sm text-orange-700/80 leading-relaxed font-medium">
                        {language === 'en' 
                          ? `To ensure your health, we require 90 days between donations. You can report again on ${nextEligibleDate?.toLocaleDateString()}.` 
                          : `আপনার স্বাস্থ্যের কথা চিন্তা করে ২বার রক্তদানের মধ্যে ৯০ দিনের বিরতি থাকা প্রয়োজন। আপনি ${nextEligibleDate?.toLocaleDateString()} তারিখে পুনরায় রিপোর্ট করতে পারবেন।`}
                      </p>
                    </div>
                    <button 
                      onClick={() => setShowReportModal(false)}
                      className="w-full bg-orange-100 text-orange-700 p-4 rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-orange-200 transition-all"
                    >
                      {t.dismiss}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{language === 'en' ? 'Donation Date' : 'রক্তদানের তারিখ'}</label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"><Calendar size={18} /></span>
                          <input 
                            type="date" 
                            value={donationForm.date}
                            onChange={(e) => setDonationForm({...donationForm, date: e.target.value})}
                            className="w-full bg-slate-50 border-none rounded-2xl p-4 pl-12 focus:ring-2 focus:ring-brand/20 outline-none font-medium"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{language === 'en' ? 'Hospital/Bank' : 'হাসপাতাল/ব্লাড ব্যাংক'}</label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"><Building2 size={18} /></span>
                          <input 
                            type="text" 
                            placeholder="e.g. DMCH"
                            value={donationForm.hospital}
                            onChange={(e) => setDonationForm({...donationForm, hospital: e.target.value})}
                            className="w-full bg-slate-50 border-none rounded-2xl p-4 pl-12 focus:ring-2 focus:ring-brand/20 outline-none font-medium text-sm"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{language === 'en' ? 'Receiver Name/Reference' : 'গ্রহীতার নাম/রেফারেন্স'}</label>
                      <input 
                        type="text" 
                        placeholder="e.g. For Mother / Emon"
                        value={donationForm.receiverName}
                        onChange={(e) => setDonationForm({...donationForm, receiverName: e.target.value})}
                        className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-brand/20 outline-none font-medium text-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">{language === 'en' ? 'Internal Notes (Optional)' : 'নোট (ঐচ্ছিক)'}</label>
                      <textarea 
                        rows={2}
                        placeholder="..."
                        value={donationForm.notes}
                        onChange={(e) => setDonationForm({...donationForm, notes: e.target.value})}
                        className="w-full bg-slate-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-brand/20 outline-none font-medium text-sm resize-none"
                      />
                    </div>
                    <button 
                      onClick={handleReportDonation}
                      disabled={reporting}
                      className="w-full bg-slate-900 text-white p-5 rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-brand transition-all shadow-xl shadow-slate-200"
                    >
                      {reporting ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                      ) : (
                        <><Save size={18} /> {language === 'en' ? 'Submit For XP' : 'রিপোর্ট সাবমিট করুন'}</>
                      )}
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function BadgeCard({ type, name, earnedOn, icon }: { type: 'gold' | 'silver' | 'bronze', name: string, earnedOn: string, icon: React.ReactNode }) {
  const colors = {
    gold: 'bg-yellow-50 text-yellow-600 border-yellow-200 shadow-yellow-100',
    silver: 'bg-slate-50 text-slate-500 border-slate-200 shadow-slate-100',
    bronze: 'bg-orange-50 text-orange-600 border-orange-200 shadow-orange-100',
  };
  
  return (
    <div className={`p-4 rounded-3xl border-2 flex flex-col items-center gap-3 text-center shadow-sm shadow-brand/5 ${colors[type]}`}>
      <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
        {icon}
      </div>
      <div>
        <div className="text-xs font-black uppercase tracking-tight">{name}</div>
        <div className="text-[10px] opacity-60 font-medium">{earnedOn}</div>
      </div>
    </div>
  );
}

function ActivityItem({ date, action, points }: { date: string, action: string, points: string }) {
  return (
    <div className="flex items-center justify-between py-2">
      <div className="flex gap-4 items-center">
        <div className="w-2 h-2 bg-brand rounded-full"></div>
        <div>
          <div className="text-sm font-bold text-slate-900">{action}</div>
          <div className="text-[10px] text-slate-400 font-medium">{date}</div>
        </div>
      </div>
      <div className="text-sm font-black text-brand">{points}</div>
    </div>
  );
}

function ToggleItem({ label, active, onClick }: { label: string, active: boolean, onClick?: () => void }) {
  return (
    <div className="flex items-center justify-between">
      {label && <span className="text-sm font-medium text-slate-600">{label}</span>}
      <div 
        onClick={onClick}
        className={`w-12 h-6 rounded-full transition-all flex items-center p-1 cursor-pointer ${active ? 'bg-brand' : 'bg-slate-200'}`}
      >
        <motion.div 
          animate={{ x: active ? 22 : 2 }}
          className="w-4 h-4 bg-white rounded-full shadow-sm" 
        />
      </div>
    </div>
  );
}

function DonorIDCardView({ userProfile, user, language }: { userProfile: any, user: any, language: 'en' | 'bn' }) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  
  // Special preview for the requester
  const isOwnerPreview = user?.email === 'tarekrohman2860@gmail.com';
  const realPoints = userProfile?.points || 0;
  const points = isOwnerPreview ? Math.max(200, realPoints) : realPoints;
  
  const isUnlocked = points >= 150;
  const progress = Math.min(100, (points / 150) * 100);

  const downloadCard = async () => {
    if (!isUnlocked || !cardRef.current || downloading) return;
    
    setDownloading(true);
    try {
      // Small delay to ensure everything is settled
      await new Promise(resolve => setTimeout(resolve, 800));

      const dataUrl = await domtoimage.toPng(cardRef.current, {
        width: 400,
        height: 640,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left'
        },
        quality: 1.0,
        bgcolor: '#ffffff'
      });
      
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: [400, 640]
      });

      pdf.addImage(dataUrl, 'PNG', 0, 0, 400, 640);
      pdf.save(`Blood_Donor_ID_${userProfile?.name || 'Hero'}.pdf`);
      
      alert(language === 'en' ? "PDF Download Started!" : "পিডিএফ ডাউনলোড শুরু হয়েছে!");
    } catch (error) {
      console.error('Download error:', error);
      alert(language === 'en' ? "Error generating PDF. Try again." : "পিডিএফ তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-8 pb-12">
      {/* Required Progress for locked state */}
      {!isUnlocked && (
        <div className="w-full max-w-sm bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-sm font-bold text-slate-900">
              {language === 'en' ? 'Unlock Progress' : 'আনলক অগ্রগতি'}
            </span>
            <span className="text-xs font-black text-brand">{points}/150 XP</span>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              className="h-full bg-brand"
            />
          </div>
          <p className="text-[10px] text-slate-500 font-medium text-center">
            {language === 'en' 
              ? `You need ${150 - points} more XP to download this card.` 
              : `আপনার আরও ${150 - points} এক্সপি প্রয়োজন এই কার্ডটি ডাউনলোড করার জন্য।`}
          </p>
        </div>
      )}

      {/* The ID Card Container */}
      <div className="relative">
        <div 
          ref={cardRef}
          style={{ 
            backgroundColor: '#ffffff', 
            borderRadius: '2.5rem', 
            width: '400px', 
            height: '640px', 
            overflow: 'hidden', 
            border: '1px solid #e2e8f0',
            position: 'relative',
            zIndex: 1,
            boxShadow: '0 40px 100px -20px rgba(0,0,0,0.4)'
          }}
        >
          {/* Premium Header/Holographic Backdrop */}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '18rem', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', pointerEvents: 'none' }}>
            <div style={{ position: 'absolute', top: '-4rem', right: '-4rem', width: '20rem', height: '20rem', backgroundColor: 'rgba(225, 29, 72, 0.2)', filter: 'blur(70px)', borderRadius: '9999px' }} />
            <div style={{ position: 'absolute', top: '8rem', left: '-4rem', width: '16rem', height: '16rem', backgroundColor: 'rgba(37, 99, 235, 0.1)', filter: 'blur(50px)', borderRadius: '9999px' }} />
            <div style={{ position: 'absolute', inset: 0, opacity: 0.1, backgroundImage: 'linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)', backgroundSize: '15px 15px' }} />
            
            {/* Watermark Pattern */}
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%) rotate(-35deg)', width: '200%', opacity: 0.04, pointerEvents: 'none', userSelect: 'none' }}>
              <div style={{ fontSize: '3rem', fontWeight: 900, color: '#ffffff', letterSpacing: '0.5em', whiteSpace: 'nowrap' }}>
                BLOOD DONOR • LIFELINE BD • CERTIFIED • 
              </div>
              <div style={{ fontSize: '3rem', fontWeight: 900, color: '#ffffff', letterSpacing: '0.5em', whiteSpace: 'nowrap', marginTop: '1.5rem' }}>
                OFFICIAL ID • HERO • LIFELINE BD • 
              </div>
            </div>
          </div>

          <div style={{ position: 'relative', zIndex: 10, padding: '3rem', display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%' }}>
            {/* Header Logos */}
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2.5rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ color: '#ffffff', fontSize: '1.5rem', fontWeight: 950, letterSpacing: '-0.05em', textTransform: 'uppercase', lineHeight: 1 }}>LifeLine BD</span>
                <span style={{ color: '#e11d48', fontSize: '10px', fontWeight: 900, letterSpacing: '0.3em', textTransform: 'uppercase', lineHeight: 1, marginTop: '0.4rem' }}>Official Unit</span>
              </div>
              <div style={{ width: '3.25rem', height: '3.25rem', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff' }}>
                <Heart size={24} fill="#e11d48" color="#e11d48" />
              </div>
            </div>

            {/* Premium Photo Frame */}
            <div style={{ position: 'relative', marginBottom: '2rem' }}>
              <div style={{ position: 'absolute', inset: '-6px', borderRadius: '4rem', border: '2px solid rgba(225, 29, 72, 0.3)', transform: 'rotate(3deg)' }} />
              <div style={{ width: '10rem', height: '10rem', borderRadius: '3.5rem', overflow: 'hidden', border: '8px solid #ffffff', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)', backgroundColor: '#ffffff' }}>
                <img 
                  src={userProfile?.avatar || user?.photoURL || `https://i.pravatar.cc/300?u=${user?.uid}`} 
                  alt="Identity" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  referrerPolicy="no-referrer"
                  crossOrigin="anonymous"
                />
              </div>
              {/* Blood Group Tag */}
              <div style={{ position: 'absolute', bottom: '-0.5rem', right: '-0.5rem', minWidth: '3.5rem', height: '3.5rem', backgroundColor: '#e11d48', borderRadius: '1.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#ffffff', border: '4px solid #ffffff', boxShadow: '0 10px 15px -3px rgba(225, 29, 72, 0.4)', padding: '0 0.5rem' }}>
                <span style={{ fontSize: '7px', fontWeight: 950, textTransform: 'uppercase', opacity: 0.9 }}>Blood</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 950, lineHeight: 1 }}>{userProfile?.bloodGroup || '--'}</span>
              </div>
            </div>

            {/* Name and Hero Title */}
            <div style={{ textAlign: 'center', marginBottom: '2.5rem', width: '100%' }}>
              <h4 style={{ fontSize: '2rem', fontWeight: 950, color: '#0f172a', letterSpacing: '-0.05em', lineHeight: 1.1, textTransform: 'uppercase', marginBottom: '0.4rem' }}>{userProfile?.name}</h4>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                <div style={{ height: '3px', width: '1rem', backgroundColor: '#e11d48', borderRadius: '9999px' }} />
                <span style={{ fontSize: '10px', fontWeight: 900, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.25em' }}>
                  {language === 'en' ? 'Certified National Hero' : 'যাচাইকৃত জাতীয় হিরো'}
                </span>
                <div style={{ height: '3px', width: '1rem', backgroundColor: '#e11d48', borderRadius: '9999px' }} />
              </div>
            </div>

            {/* Centered Watermark Heart */}
            <div style={{ position: 'absolute', top: '70%', transform: 'translateY(-50%)', opacity: 0.03, pointerEvents: 'none' }}>
              <Heart size={140} fill="#0f172a" />
            </div>

            {/* Grid Stats Area */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', width: '100%', position: 'relative', zIndex: 20 }}>
              <div style={{ padding: '0.875rem 1rem', backgroundColor: '#f8fafc', borderRadius: '1.25rem', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '8px', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{language === 'en' ? 'Birth Year' : 'জন্ম সাল'}</span>
                <span style={{ fontSize: '13px', fontWeight: 900, color: '#1e293b' }}>{(userProfile?.dob || '----').split('-')[0]}</span>
              </div>
              
              <div style={{ padding: '0.875rem 1rem', backgroundColor: '#f8fafc', borderRadius: '1.25rem', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '8px', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{language === 'en' ? 'Status' : 'অবস্থা'}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <CheckCircle2 size={10} style={{ color: '#22c55e' }} />
                  <span style={{ fontSize: '11px', fontWeight: 900, color: '#22c55e', textTransform: 'uppercase' }}>{language === 'en' ? 'Verified' : 'ভেরিফাইড'}</span>
                </div>
              </div>

              <div style={{ padding: '1.25rem', background: '#f8fafc', borderRadius: '1.5rem', border: '1px solid #f1f5f9', gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{language === 'en' ? 'Digital Secure Key' : 'ডিজিটাল সিকিউরিটি কি'}</span>
                  <span style={{ fontSize: '8px', color: '#e11d48', fontWeight: 800, textTransform: 'uppercase' }}>Secure</span>
                </div>
                <span style={{ fontSize: '12px', fontFamily: 'monospace', fontWeight: 900, color: '#0f172a', letterSpacing: '0.15em' }}>{userProfile?.nid || 'XXXXXXXXXXXXX'}</span>
              </div>
            </div>

            {/* Footer with Scan and Seal */}
            <div style={{ marginTop: 'auto', width: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ width: '4rem', height: '4rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '0.625rem', padding: '6px', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '2px' }}>
                  {Array.from({ length: 25 }).map((_, i) => (
                    <div key={i} style={{ backgroundColor: Math.random() > 0.4 ? '#0f172a' : 'transparent', borderRadius: '1px' }} />
                  ))}
                </div>
                <span style={{ fontSize: '8px', color: '#cbd5e1', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Digital Scan</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'serif', fontSize: '1rem', color: '#0f172a', opacity: 0.6, marginBottom: '-4px' }}>LifeLine BD</div>
                  <div style={{ width: '80px', height: '1px', backgroundColor: '#e2e8f0' }} />
                  <span style={{ fontSize: '8px', color: '#cbd5e1', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Authorized Agent</span>
                </div>
                
                <div style={{ padding: '0.5rem 1rem', background: '#0f172a', color: '#ffffff', borderRadius: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 8px 16px -4px rgba(0,0,0,0.2)' }}>
                  <Award size={12} style={{ color: '#e11d48' }} />
                  <span style={{ fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Elite Donor</span>
                </div>
              </div>
            </div>
          </div>
          
          {/* Edge Security Feature */}
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '6px', background: 'repeating-linear-gradient(90deg, #e11d48, #e11d48 25px, #0f172a 25px, #0f172a 50px)' }} />

          {/* Locked State Overlay */}
          {!isUnlocked && (
            <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(255, 255, 255, 0.98)', zIndex: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem', textAlign: 'center' }}>
              <div style={{ width: '5.5rem', height: '5.5rem', backgroundColor: '#f8fafc', borderRadius: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1', marginBottom: '1.5rem', border: '1px solid #f1f5f9' }}>
                <Lock size={36} />
              </div>
              <h5 style={{ fontSize: '1.25rem', fontWeight: 950, color: '#0f172a', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '-0.02em' }}>{language === 'en' ? 'Hero Card Locked' : 'হিরো কার্ড লকড'}</h5>
              <p style={{ fontSize: '13px', color: '#64748b', fontWeight: 600, lineHeight: 1.6 }}>
                {language === 'en' 
                  ? 'Complete more donations or contribute to LifeLine BD to unlock your official identity card.' 
                  : 'আপনার অফিসিয়াল আইডেন্টিটি কার্ড আনলক করতে আরও রক্তদান করুন অথবা লাইফলাইন বিডিতে অবদান রাখুন।'}
              </p>
            </div>
          )}
        </div>

        {/* Download Button */}
        <button 
          onClick={downloadCard}
          disabled={!isUnlocked || downloading}
          className={`absolute -bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 px-10 py-5 rounded-[1.5rem] font-black uppercase tracking-widest text-xs transition-all shadow-2xl ${
            isUnlocked && !downloading
              ? 'bg-slate-900 text-white hover:bg-slate-800 active:scale-95 shadow-slate-200' 
              : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
          }`}
        >
          {downloading ? (
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
          ) : (
            <Camera size={18} />
          )}
          {downloading 
            ? (language === 'en' ? 'Processing...' : 'প্রসেসিং...')
            : (language === 'en' ? 'Download Achievement Card' : 'অ্যাচিভমেন্ট কার্ড ডাউনলোড করুন')
          }
        </button>
      </div>

      <div className="max-w-md text-center mt-4">
        <p className="text-[11px] text-slate-400 font-semibold leading-relaxed tracking-tight px-8">
          {language === 'en' 
            ? 'This digital identification card confirms your status as a verified blood donor. Use it to avail priority services at partner clinics.' 
            : 'এই ডিজিটাল পরিচয়পত্রটি একজন ভেরিফাইড রক্তদাতা হিসেবে আপনার স্থিতি নিশ্চিত করে। পার্টনার ক্লিনিকগুলোতে অগ্রাধিকারমূলক সেবা পেতে এটি ব্যবহার করুন।'}
        </p>
      </div>
    </div>
  );
}


