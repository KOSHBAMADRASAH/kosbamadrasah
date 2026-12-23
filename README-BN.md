# KOSBA ISLAMIA DAKHIL MADRASAH — EIIN 131805

## এই প্যাকেজে কী আছে
- বাংলা ওয়েব ড্যাশবোর্ড
- Supabase ইমেইল/পাসওয়ার্ড লগইন
- শিক্ষার্থী, শিক্ষক-কর্মচারী, হাজিরা, ফি, পরীক্ষা, ভর্তি আবেদন ও লাইব্রেরির প্রাথমিক CRUD
- রিপোর্ট প্রিন্টের প্রাথমিক ব্যবস্থা
- `schema.sql` ডাটাবেজ টেবিল ও প্রাথমিক RLS policy

## অনলাইনে প্রকাশ (ফ্রি সাবডোমেইন)
1. Supabase-এ একটি project খুলুন: https://supabase.com
2. SQL Editor-এ `schema.sql`-এর সম্পূর্ণ SQL রান করুন।
3. Authentication > Users থেকে প্রথম Admin user তৈরি করুন।
4. Table Editor > profiles-এ ওই user-এর UUID, full_name এবং role=`admin` দিয়ে row যোগ করুন।
5. Project Settings > API থেকে Project URL ও anon/public key কপি করে `config.js`-এ বসান।
6. GitHub-এ এই ফোল্ডার upload করুন।
7. Cloudflare Pages-এ GitHub repository connect করে deploy করুন। Project name হিসেবে `kosba-madrasah` দিলে সাবডোমেইন হতে পারে `kosba-madrasah.pages.dev` (নামটি খালি থাকা সাপেক্ষে)।
8. Supabase Authentication > URL Configuration-এ আপনার Pages URL-টি Site URL ও Redirect URL হিসেবে যোগ করুন।

Cloudflare Pages free static hosting-এর জন্য উপযুক্ত; free plan ও সীমা পরিবর্তিত হতে পারে। Hosting deploy না করা পর্যন্ত কোনো public URL তৈরি হবে না।

## নিরাপত্তা ও অসম্পূর্ণ অংশ
- `config.js`-এ শুধু Supabase anon/public key ব্যবহার করবেন; কখনো service_role key browser-এ দেবেন না।
- এই starter-এ প্রাথমিক login এবং authenticated read/insert policy আছে। Production-এ ব্যবহারের আগে admin/office/teacher অনুযায়ী granular RLS policy, audit log, backup/restore test, password recovery, rate limiting এবং data retention policy যোগ করুন।
- SMS gateway, public online admission form with spam protection, marksheet/GPA rules, student ID, fee receipt numbering, book issue/return এবং attendance bulk entry এখনো যুক্ত করা বাকি।
- Free hosting/database-এর সীমা আছে; গুরুত্বপূর্ণ শিক্ষার্থী/আর্থিক তথ্যের production ব্যবহারের আগে paid backup ও uptime plan বিবেচনা করুন।
- শিক্ষার্থীর ব্যক্তিগত তথ্য বাস্তব ব্যবহারের আগে প্রতিষ্ঠানের অনুমোদন ও অভিভাবকের প্রযোজ্য সম্মতি নিশ্চিত করুন।

## Role
`profiles.role`: `admin`, `office`, `teacher`। বর্তমান starter UI role display করে; সব action-এর granular permission enforce করতে SQL policy আরও কঠোর করা আবশ্যক।
