/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const TRANSLATIONS = {
  en: {
    home: 'Home',
    explore: 'Explore',
    leaderboard: 'Leaderboard',
    profile: 'Profile',
    hero_title: 'Saving Lives, One Drop at a Time',
    hero_subtitle: 'Join the largest community of verified blood donors in Bangladesh and make a difference today.',
    find_hero: 'Find a Hero',
    become_hero: 'Become a Hero',
    verified_donors: 'Verified Donors',
    total_donations: 'Total Donations',
    blood_requests: 'Blood Requests',
    find_a_hero: 'Find a Hero',
    search_subtitle: 'Search through verified donors across Bangladesh',
    name_phone: 'Name or Phone...',
    blood_type: 'Blood Type',
    all_districts: 'All Districts',
    upazila_placeholder: 'Upazila / Thana...',
    call_now: 'Call Now',
    last_donated: 'Last Donated',
    top_life_savers: 'Top Life Savers',
    rank: 'Rank',
    donor: 'Donor',
    points: 'Points',
    donations: 'Donations',
    edit_profile: 'Edit Profile',
    save_changes: 'Save Changes',
    cancel: 'Cancel',
    blood_group: 'Blood Group',
    district: 'District',
    upazila: 'Upazila / Thana',
    available: 'Available for Donation',
    member_since: 'Member since',
    settings: 'Settings',
    language: 'Language',
    copied: 'Copied!',
    phone_number: 'Phone Number',
  },
  bn: {
    home: 'হোম',
    explore: 'খুঁজুন',
    leaderboard: 'সেরা তালিকা',
    profile: 'প্রোফাইল',
    hero_title: 'এক বিন্দু রক্ত বাঁচায় একটি প্রাণ',
    hero_subtitle: 'বাংলাদেশের সব বৃহৎ ভেরিফাইড রক্তদাতা কমিউনিটিতে যোগ দিন এবং আজই ইতিবাচক পরিবর্তন আনুন।',
    find_hero: 'দাতা খুঁজুন',
    become_hero: 'দাতা হোন',
    verified_donors: 'ভেরিফাইড দাতা',
    total_donations: 'মোট রক্তদান',
    blood_requests: 'রক্তের অনুরোধ',
    find_a_hero: 'দাতা খুঁজুন',
    search_subtitle: 'সারা বাংলাদেশের ভেরিফাইড রক্তদাতাদের খুঁজুন',
    name_phone: 'নাম বা ফোন নম্বর...',
    blood_type: 'রক্তের গ্রুপ',
    all_districts: 'সব জেলা',
    upazila_placeholder: 'উপজেলা / থানা...',
    call_now: 'এখনই কল দিন',
    last_donated: 'শেষ রক্তদান',
    top_life_savers: 'সেরা রক্তদাতারা',
    rank: 'র‍্যাঙ্ক',
    donor: 'রক্তদাতা',
    points: 'পয়েন্ট',
    donations: 'রক্তদান',
    edit_profile: 'প্রোফাইল এডিট',
    save_changes: 'পরিবর্তন সেভ করুন',
    cancel: 'বাতিল',
    blood_group: 'রক্তের গ্রুপ',
    district: 'জেলা',
    upazila: 'উপজেলা / থানা',
    available: 'রক্তদানে প্রস্তুত',
    member_since: 'সদস্য হয়েছেন',
    settings: 'সেটিংস',
    language: 'ভাষা',
    copied: 'কপি হয়েছে!',
    phone_number: 'ফোন নম্বর',
  }
};

export const DISTRICTS = [
  'Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura', 'Brahmanbaria', 'Chandpur', 'Chapai Nawabganj', 'Chattogram', 'Chuadanga', 'Cox\'s Bazar', 'Cumilla', 'Dhaka', 'Dinajpur', 'Faridpur', 'Feni', 'Gaibandha', 'Gazipur', 'Gopalganj', 'Habiganj', 'Jamalpur', 'Jashore', 'Jhalokati', 'Jhenaidah', 'Joypurhat', 'Khagrachhari', 'Khulna', 'Kishoreganj', 'Kurigram', 'Kushtia', 'Lakshmipur', 'Lalmonirhat', 'Madaripur', 'Magura', 'Manikganj', 'Meherpur', 'Moulvibazar', 'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj', 'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna', 'Panchagarh', 'PatuaKhali', 'Pirojpur', 'Rajbari', 'Rajshahi', 'Rangamati', 'Rangpur', 'Satkhira', 'Shariatpur', 'Sherpur', 'Sirajganj', 'Sunamganj', 'Sylhet', 'Tangail', 'Thakurgaon'
];

export interface Donor {
  id: string;
  uid?: string;
  name: string;
  email: string;
  bloodGroup: string;
  district: string;
  upazila: string;
  location: string; // Combined display name or legacy
  phone: string;
  lastDonation: string;
  points: number;
  totalDonations: number;
  isAvailable: boolean;
  avatar: string;
}

export const DONORS: Donor[] = [
  {
    id: '1',
    name: 'Anisur Rahman',
    email: 'anisur@example.com',
    bloodGroup: 'B+',
    district: 'Dhaka',
    upazila: 'Dhanmondi',
    location: 'Dhaka - Dhanmondi',
    phone: '01712345678',
    lastDonation: '2024-01-15',
    points: 120,
    totalDonations: 4,
    isAvailable: true,
    avatar: 'https://i.pravatar.cc/150?u=1',
  },
  {
    id: '2',
    name: 'Fatima Zohra',
    email: 'fatima@example.com',
    bloodGroup: 'O+',
    district: 'Dhaka',
    upazila: 'Uttara',
    location: 'Dhaka - Uttara',
    phone: '01887654321',
    lastDonation: '2023-11-20',
    points: 85,
    totalDonations: 2,
    isAvailable: true,
    avatar: 'https://i.pravatar.cc/150?u=2',
  },
  {
    id: '3',
    name: 'Sagor Ahmed',
    email: 'sagor@example.com',
    bloodGroup: 'A+',
    district: 'Chattogram',
    upazila: 'Agrabad',
    location: 'Chattogram - Agrabad',
    phone: '01911223344',
    lastDonation: '2024-03-01',
    points: 30,
    totalDonations: 1,
    isAvailable: false,
    avatar: 'https://i.pravatar.cc/150?u=3',
  },
  {
    id: '4',
    name: 'Tamim Iqbal',
    email: 'tamim@example.com',
    bloodGroup: 'O-',
    district: 'Dhaka',
    upazila: 'Mirpur',
    location: 'Dhaka - Mirpur',
    phone: '01555667788',
    lastDonation: '2023-09-10',
    points: 210,
    totalDonations: 7,
    isAvailable: true,
    avatar: 'https://i.pravatar.cc/150?u=4',
  },
  {
    id: '5',
    name: 'Nusrat Jahan',
    email: 'nusrat@example.com',
    bloodGroup: 'AB+',
    district: 'Sylhet',
    upazila: 'Zindabazar',
    location: 'Sylhet - Zindabazar',
    phone: '01333445566',
    lastDonation: '2024-02-28',
    points: 45,
    totalDonations: 2,
    isAvailable: true,
    avatar: 'https://i.pravatar.cc/150?u=5',
  },
  {
    id: '6',
    name: 'Kamrul Hasan',
    email: 'kamrul@example.com',
    bloodGroup: 'A-',
    district: 'Khulna',
    upazila: 'Shibu',
    location: 'Khulna - Shibu',
    phone: '01666778899',
    lastDonation: '2024-03-20',
    points: 15,
    totalDonations: 1,
    isAvailable: true,
    avatar: 'https://i.pravatar.cc/150?u=6',
  }
];
