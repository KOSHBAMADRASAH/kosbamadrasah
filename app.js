
const cfg = window.KOSBA_CONFIG || {};

const configured =
  cfg.SUPABASE_URL?.startsWith("https://") &&
  !cfg.SUPABASE_URL.includes("PASTE_") &&
  cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_ANON_KEY.includes("PASTE_");

const $ = id => document.getElementById(id);

let sb = null;
let profile = null;
let editingExamId = null;
let tab = "dashboard";
let editingId = null;
let attendanceView = "menu";

const modules = {
  students: ["শিক্ষার্থী", "name,father_name,mother_name,class_name,roll,phone,address,date_of_birth,guardian_phone"],
  staff: ["শিক্ষক-কর্মচারী", "name,designation,phone"],
  attendance: ["হাজিরা", "attendance_date,class_name,roll,status"],
  fees: ["ফি আদায়", "student_name,roll,fee_type,amount,paid_date"],
  exams: ["পরীক্ষার নম্বর", "student_name,roll,class_name,subject,marks,total_marks"],
results: ["পরীক্ষার ফলাফল", "exam_name,exam_year,class_name"],
  admissions: ["ভর্তি আবেদন", "application_no,name,father_name,mother_name,father_nid,mother_nid,birth_registration_no,date_of_birth,phone,father_phone,mother_phone,guardian_name,guardian_phone,class_name,address,previous_institution,previous_class,previous_registration_no,previous_passing_year,previous_group,status,approval_status"],

  books: ["লাইব্রেরি", "title,author,quantity"]
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

const labels = {
  name: "নাম",
  father_name: "পিতার নাম",
  mother_name: "মাতার নাম",
  class_name: "শ্রেণি",
  roll: "রোল",
  phone: "মোবাইল",
  address: "ঠিকানা",
  previous_institution: "পূর্বের প্রতিষ্ঠানের নাম",
previous_class: "পূর্বের শ্রেণী",
previous_registration_no: "রেজিস্ট্রেশন নং",
previous_passing_year: "পাশের সন",
previous_group: "গ্রুপ",
  date_of_birth: "জন্মতারিখ",
  guardian_phone: "অভিভাবকের মোবাইল",
  designation: "পদবি",
  attendance_date: "তারিখ",
  status: "অবস্থা",
  student_name: "শিক্ষার্থীর নাম",
  fee_type: "ফি-এর ধরন",
  amount: "টাকার পরিমাণ",
  paid_date: "আদায়ের তারিখ",
  subject: "বিষয়",
  marks: "প্রাপ্ত নম্বর",
  total_marks: "পূর্ণমান",
  title: "বইয়ের নাম",
  author: "লেখক",
  quantity: "সংখ্যা"
};

function msg(t) {
  $("loginMsg").textContent = t;
}


// শুরু
async function start() {
  try {
    if (!configured) {
      $("setup").classList.remove("hidden");
      msg("কনফিগারেশন অসম্পূর্ণ। config.js পরীক্ষা করুন।");
      $("loginBtn").disabled = true;
      return;
    }

    if (!window.supabase) {
      msg("Supabase লাইব্রেরি লোড হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।");
      return;
    }

    sb = window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    );

    // সেশন পরিবর্তন হলে নিরাপদে পুনরায় পরীক্ষা
    sb.auth.onAuthStateChange((event, session) => {
      setTimeout(() => {
        loadSession();
      }, 0);
    });

    await loadSession();

  } catch (error) {
    console.error("Start error:", error);
    msg("সফটওয়্যার চালু হয়নি: " + error.message);
  }
}

// লগইন সেশন
async function loadSession() {
  if (!sb) return;

  try {
    const { data, error } = await sb.auth.getSession();

    if (error) throw error;

    const session = data.session;

    if (!session) {
      profile = null;
      $("app").classList.add("hidden");
      $("login").classList.remove("hidden");
      return;
    }
// শিক্ষকের প্রথম লগইনে পাসওয়ার্ড পরিবর্তন
if (
  session.user.user_metadata?.must_change_password === true
) {
  const newPassword = prompt(
    "প্রথমবার প্রবেশ করেছেন। নতুন পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর):"
  );

  if (!newPassword) {
    await sb.auth.signOut();
    alert("নতুন পাসওয়ার্ড না দিলে প্রবেশ করা যাবে না।");
    return;
  }

  if (newPassword.length < 8) {
    await sb.auth.signOut();
    alert("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
    return;
  }

  const confirmPassword = prompt("নতুন পাসওয়ার্ড আবার লিখুন:");

  if (newPassword !== confirmPassword) {
    await sb.auth.signOut();
    alert("দুটি পাসওয়ার্ড মেলেনি। আবার লগইন করুন।");
    return;
  }

  const { error: passwordError } = await sb.auth.updateUser({
    password: newPassword,
    data: {
      must_change_password: false
    }
  });

  if (passwordError) {
    await sb.auth.signOut();
    alert("পাসওয়ার্ড পরিবর্তন হয়নি: " + passwordError.message);
    return;
  }

  alert("আপনার নতুন পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।");
}
    const { data: userProfile, error: profileError } = await sb
      .from("profiles")
      .select("full_name,role")
      .eq("id", session.user.id)
      .single();

    if (profileError || !userProfile) {
      $("app").classList.add("hidden");
      $("login").classList.remove("hidden");

      msg(
        "লগইন হয়েছে, কিন্তু প্রোফাইল পাওয়া যায়নি: " +
        (profileError?.message || "Profile missing")
      );
      return;
    }

    profile = userProfile;

    $("login").classList.add("hidden");
    $("app").classList.remove("hidden");

    $("welcome").textContent =
      profile.full_name || session.user.email;

    $("role").textContent = profile.role || "";

    await render();

  } catch (error) {
    console.error("Session error:", error);

    $("app").classList.add("hidden");
    $("login").classList.remove("hidden");

    msg("সেশন পরীক্ষা করতে সমস্যা হয়েছে: " + error.message);
  }
}

$("loginBtn").onclick = async () => {
  if (!sb) {
    alert("ডাটাবেজ সংযোগ চালু হয়নি।");
    return;
  }

  const loginId = $("email").value.trim();
  const password = $("password").value;

  msg("লগইন হচ্ছে…");

  // অ্যাডমিনের ইমেইল দিয়ে লগইন
  if (loginId.includes("@")) {
    const { error } = await sb.auth.signInWithPassword({
      email: loginId,
      password: password
    });

    msg(error ? error.message : "");

    if (!error) await loadSession();
    return;
  }

  // শিক্ষকের আইডি দিয়ে লগইন
  try {
    const response = await fetch(
      "https://muddy-feather-512b.koshbaidmadrasah.workers.dev",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          action: "teacher_login",
          teacher_id: loginId,
          password: password
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
   throw new Error(result.details || result.error || "শিক্ষক লগইন হয়নি।");
    }

    const { error } = await sb.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token
    });

    if (error) throw error;

    msg("");
    await loadSession();

  } catch (error) {
    msg(error.message);
  }
};
// শিক্ষক আবেদন ফর্ম দেখানো
$("teacherApplicationBtn").onclick = () => {
  const form = $("teacherApplicationForm");

  form.style.display =
    form.style.display === "none" ? "block" : "none";
};

// শিক্ষক আবেদন জমা
$("publicTeacherForm").onsubmit = async e => {
  e.preventDefault();

  if (!sb) {
    alert("ডাটাবেজ সংযোগ চালু হয়নি।");
    return;
  }

  const form = e.target;
  const submitButton = form.querySelector('button[type="submit"]');
  const message = $("teacherApplicationMessage");

  const obj = Object.fromEntries(new FormData(form));

  obj.teacher_id = obj.teacher_id.trim();
  obj.full_name = obj.full_name.trim();
  obj.phone = obj.phone.trim();
  obj.designation = obj.designation.trim();
  obj.email = obj.email.trim().toLowerCase();
  obj.status = "pending";

  submitButton.disabled = true;
  message.textContent = "আবেদন জমা হচ্ছে...";

  const { error } = await sb
    .from("teacher_applications")
    .insert(obj);

  submitButton.disabled = false;

  if (error) {
    message.textContent = "আবেদন জমা হয়নি: " + error.message;
    return;
  }

  message.textContent =
    "আপনার আবেদন সফলভাবে জমা হয়েছে। অ্যাডমিনের অনুমোদনের অপেক্ষায় থাকুন।";

  form.reset();
};
$("logoutBtn").onclick = async () => {
  await sb.auth.signOut();
};

$("nav").onclick = e => {
  const b = e.target.closest("[data-tab]");

  if (b) {
    tab = b.dataset.tab;

    if (tab === "attendance") {
      attendanceView = "menu";
    }

    render();
  }
};

// ছবি আপলোড
async function uploadStudentPhoto(file) {
  if (!file) return null;

  if (!file.type.startsWith("image/")) {
    throw new Error("শুধু ছবি আপলোড করা যাবে");
  }

  if (file.size > 2 * 1024 * 1024) {
    throw new Error("ছবির সাইজ ২ MB-এর কম হতে হবে");
  }

  const ext = file.name.split(".").pop().toLowerCase();
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await sb.storage
    .from("student-photos")
    .upload(path, file);

  if (error) throw error;

  return path;
}

// ফরম তৈরি
function formFor(key) {

    
  if (key === "exams") {
    
    return `
      <form id="entry" data-table="exams">
        <div class="row">

          <label>শ্রেণি নির্বাচন করুন
            <select name="class_name" id="examClass" required>
              <option value="">শ্রেণি নির্বাচন করুন</option>
              <option value="৬ষ্ঠ">৬ষ্ঠ</option>
              <option value="৭ম">৭ম</option>
              <option value="৮ম">৮ম</option>
              <option value="৯ম">৯ম</option>
              <option value="১০ম">১০ম</option>
            </select>
          </label>

       
<label>রোল নম্বর লিখুন
  <div style="display:flex; gap:8px;">
    <input type="number" id="examRollSearch"
      placeholder="রোল নম্বর লিখুন" required>
    <button type="button" id="searchExamRoll">
      খুঁজুন
    </button>
  </div>
  <input type="hidden" name="roll" id="examRollValue">
</label>


<label>শিক্ষার্থীর নাম
  <input name="student_name" id="examStudentName" readonly required>
</label>
          <label>পরীক্ষার নাম
  <select name="exam_name" id="examName" required>
    <option value="">পরীক্ষা নির্বাচন করুন</option>
    <option value="অর্ধবার্ষিক">অর্ধবার্ষিক</option>
    <option value="বার্ষিক">বার্ষিক</option>
    <option value="নির্বাচনী">নির্বাচনী</option>
  </select>
</label>

          <label>শিক্ষাবর্ষ
  <select name="exam_year" id="examYear" required>
    <option value="2026" selected>২০২৬</option>
    <option value="2027">২০২৭</option>
  </select>
</label>

                            <label>বিষয়
            <select name="subject" id="examSubject" required>
              <option value="">বিষয় নির্বাচন করুন</option>
              <option value="কুরআন মাজিদ ও তাজভিদ">কুরআন মাজিদ ও তাজভিদ</option>
              <option value="আকাইদ ও ফিকহ">আকাইদ ও ফিকহ</option>
              <option value="আরবি ১ম পত্র">আরবি ১ম পত্র</option>
              <option value="আরবি ২য় পত্র">আরবি ২য় পত্র</option>
              <option value="বাংলা ১ম পত্র">বাংলা ১ম পত্র</option>
              <option value="বাংলা ২য় পত্র">বাংলা ২য় পত্র</option>
              <option value="ইংরেজি ১ম পত্র">ইংরেজি ১ম পত্র</option>
              <option value="ইংরেজি ২য় পত্র">ইংরেজি ২য় পত্র</option>
              <option value="গণিত">গণিত</option>
              <option value="বিজ্ঞান">বিজ্ঞান</option>
              <option value="বাংলাদেশ ও বিশ্বপরিচয়">বাংলাদেশ ও বিশ্বপরিচয়</option>
              <option value="তথ্য ও যোগাযোগ প্রযুক্তি">তথ্য ও যোগাযোগ প্রযুক্তি</option>
              <option value="কৃষিশিক্ষা">কৃষিশিক্ষা</option>
              <option value="গার্হস্থ্য বিজ্ঞান">গার্হস্থ্য বিজ্ঞান</option>
              <option value="শারীরিক শিক্ষা ও স্বাস্থ্য">শারীরিক শিক্ষা ও স্বাস্থ্য</option>
              <option value="কর্ম ও জীবনমুখী শিক্ষা">কর্ম ও জীবনমুখী শিক্ষা</option>
            </select>
          </label>

<label>পূর্ণমান
  <select name="total_marks" id="examTotalMarks" required>
    <option value="">পূর্ণমান নির্বাচন করুন</option>
    <option value="100">১০০</option>
    <option value="50">৫০</option>
    <option value="25">২৫</option>
  </select>
</label>

<label>লিখিত প্রাপ্ত নম্বর
  <input name="written_marks" id="writtenMarks"
    type="number" min="0" value="0" required>
</label>

<label id="mcqMarksLabel" style="display:none">
  MCQ প্রাপ্ত নম্বর
  <input name="mcq_marks" id="mcqMarks"
    type="number" min="0" value="0">
</label>

<label id="practicalMarksLabel" style="display:none">
  ব্যবহারিক প্রাপ্ত নম্বর
  <input name="practical_marks" id="practicalMarks"
    type="number" min="0" value="0">
</label>

<label>মোট প্রাপ্ত নম্বর
  <input name="marks" id="examMarks"
    type="number" min="0" readonly required>
</label>


        </div>
        <div id="examDuplicateStatus"
             style="font-weight:bold; margin:10px 0;">
        </div>

        <button>নম্বর সংরক্ষণ করুন</button>
      </form>
    `;
  }
  const cols = modules[key][1].split(",");

  const photoField = key === "students"
    ? `<label>শিক্ষার্থীর ছবি
        <input type="file" name="student_photo" accept="image/*">
      </label>`
    : "";

  return `<form id="entry" data-table="${key}">
    <div class="row">
      ${cols.map(c => `
        <label>${labels[c] || c}
          <input name="${c}"
            ${["amount","marks","total_marks","quantity","roll"].includes(c) ? "type=number" : ""}
            ${["paid_date","attendance_date","date_of_birth"].includes(c) ? "type=date" : ""}
            ${["name","title","amount","roll","class_name"].includes(c) ? "required" : ""}
          >
        </label>
      `).join("")}
      ${photoField}
    </div>
    <button>সংরক্ষণ করুন</button>
  </form>`;
}

// মূল পৃষ্ঠা
async function render() {
  const c = $("content");
if (tab === "results") {
  c.innerHTML = `
    <h2>পরীক্ষার ফলাফল</h2>

    <div class="actions">
      <label>পরীক্ষার নাম
        <select id="resultExam">
          <option value="">নির্বাচন করুন</option>
          <option value="অর্ধবার্ষিক">অর্ধবার্ষিক</option>
          <option value="বার্ষিক">বার্ষিক</option>
          <option value="নির্বাচনী">নির্বাচনী</option>
        </select>
      </label>

      <label>সাল
        <input type="number" id="resultYear" value="2026">
      </label>

      <label>শ্রেণি
        <select id="resultClass">
          <option value="">নির্বাচন করুন</option>
          <option value="৬ষ্ঠ">৬ষ্ঠ</option>
          <option value="৭ম">৭ম</option>
          <option value="৮ম">৮ম</option>
          <option value="৯ম">৯ম</option>
          <option value="১০ম">১০ম</option>
        </select>
      </label>

      <button id="showResults">ফলাফল দেখুন</button>
    </div>

        <div id="resultTable"></div>
  `;

  $("showResults").onclick = loadExamResults;

  return;
}
  if (tab === "dashboard") {
    const today = new Date().toLocaleDateString("bn-BD");
    const clock = new Date().toLocaleTimeString("bn-BD");

    const counts = {};

for (const k of Object.keys(modules).filter(k => k !== "results")) {
      const { count } = await sb
        .from(k)
        .select("*", { count: "exact", head: true });

      counts[k] = count || 0;
    }

    c.innerHTML = `
      <div class="notice">
        আজকের তারিখ: ${today} | সময়: ${clock}
      </div>
      <h2>প্রশাসনিক ড্যাশবোর্ড</h2>
      <div class="grid">
        ${Object.entries(counts).map(([k,v]) => `
          <div class="stat">
            ${modules[k][0]}
            <b>${v}</b>
          </div>
        `).join("")}
      </div>
      <div class="notice">
        অনলাইন ডাটাবেজ সক্রিয়।
        আপনার অনুমোদিত ভূমিকা: ${esc(profile.role)}।
      </div>
    `;

    return;
  }

  if (tab === "reports") {
    c.innerHTML = `
      <h2>রিপোর্ট ও প্রিন্ট</h2>
      <p>প্রয়োজনীয় মডিউলে গিয়ে তালিকা দেখুন।</p>
      <button onclick="window.print()">প্রিন্ট করুন</button>
    `;
    return;
  }
  // শিক্ষক আবেদনসমূহ
  if (tab === "teacherApplications") {

    if (profile?.role !== "admin") {
      c.innerHTML = "<p>শুধু অ্যাডমিন এই তালিকা দেখতে পারবেন।</p>";
      return;
    }

    c.innerHTML = "<h2>শিক্ষক আবেদনসমূহ</h2><p>আবেদন লোড হচ্ছে...</p>";

    const { data, error } = await sb
      .from("teacher_applications")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      c.innerHTML =
        "<h2>শিক্ষক আবেদনসমূহ</h2><p>সমস্যা: " +
        esc(error.message) + "</p>";
      return;
    }

    c.innerHTML = `
      <h2>শিক্ষক আবেদনসমূহ</h2>

      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>শিক্ষক আইডি</th>
              <th>নাম</th>
              <th>মোবাইল</th>
              <th>পদবি</th>
<th>অবস্থা</th>
<th>কাজ</th>
            </tr>
          </thead>

          <tbody>
            ${data.map(t => `
              <tr>
                <td>${esc(t.teacher_id)}</td>
                <td>${esc(t.full_name)}</td>
                <td>${esc(t.phone)}</td>
           <td>${esc(t.designation || "")}</td>
<td>${esc(t.status)}</td>
<td>
  ${
    t.status === "pending"
      ? `
        <button onclick="updateTeacherApplication(${t.id}, 'approved')">
          অনুমোদন
        </button>
        <button class="light" onclick="updateTeacherApplication(${t.id}, 'rejected')">
          বাতিল
        </button>
      `
      : t.status === "approved"
        ? `
          <button onclick="createTeacherAccount('${esc(t.teacher_id)}')">
            অ্যাকাউন্ট তৈরি
          </button>
        `
        : "আবেদন বাতিল"
  }
</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    return;
  }
  const key = tab;

  if (tab === "attendance" && attendanceView === "report") {
    showMonthlyReport();
    return;
  }

  if (tab === "attendance" && attendanceView === "menu") {
    c.innerHTML = `
      <h2>হাজিরা ব্যবস্থাপনা</h2>
      <div class="actions">
        <button id="newAttendance">নতুন হাজিরা</button>
        <button id="monthlyReport" class="light">মাসিক রিপোর্ট</button>
        <button id="newReport" class="light">নতুন রিপোর্ট</button>
      </div>
    `;

    $("newAttendance").onclick = () => {
      attendanceView = "entry";
      render();
    };

    $("monthlyReport").onclick = () => {
      attendanceView = "report";
      render();
    };

    $("newReport").onclick = () => {
      attendanceView = "report";
      render();
    };

    return;
  }

  c.innerHTML = `
    <h2>${modules[key][0]} ব্যবস্থাপনা</h2>
  

    ${formFor(key)}

    <div class="actions">
      <input id="searchStudent" type="text"
        placeholder="নাম, রোল, শ্রেণি বা প্রয়োজনীয় তথ্য দিয়ে খুঁজুন">

      <button class="light" id="refresh">
        তালিকা রিফ্রেশ
      </button>
    </div>

    <div id="rows" class="tablewrap"></div>
  `;

// পরীক্ষার শিক্ষার্থী তালিকা ও নম্বর গণনা
// পরীক্ষার শিক্ষার্থী তালিকা ও নম্বর গণনা
if (key === "exams") {

  const classField = $("examClass");
  const yearField = $("examYear");
  const nameField = $("examStudentName");
  const rollValueField = $("examRollValue");

  const subjectField = $("examSubject");
 const examNameField = $("examName");
const duplicateStatus = $("examDuplicateStatus");
const saveButton = $("entry").querySelector('button:not([type="button"])');
const originalSaveButtonText = saveButton.textContent;
let duplicateCheckNumber = 0; 
  const totalField = $("examTotalMarks");
  const writtenField = $("writtenMarks");
  const mcqField = $("mcqMarks");
  const practicalField = $("practicalMarks");
  const marksField = $("examMarks");

  const mcqLabel = $("mcqMarksLabel");
  const practicalLabel = $("practicalMarksLabel");

  const rollSearch = $("examRollSearch");
  const searchButton = $("searchExamRoll");
  // রোল নম্বর দিয়ে শিক্ষার্থী খোঁজা
  // শ্রেণির নাম একই ফরম্যাটে রূপান্তর
function normalizeClass(value) {
  const v = String(value || "").trim().toLowerCase();

  if (["৬ষ্ঠ", "৬ষ্ট", "ষষ্ঠ", "six", "6"].includes(v)) return "৬ষ্ঠ";
  if (["৭ম", "সপ্তম", "seven", "7"].includes(v)) return "৭ম";
  if (["৮ম", "অষ্টম", "eight", "8"].includes(v)) return "৮ম";
  if (["৯ম", "নবম", "nine", "9"].includes(v)) return "৯ম";
  if (["১০ম", "দশম", "ten", "10"].includes(v)) return "১০ম";

  return v;
}
  async function searchStudentByRoll() {
    const selectedClass = classField.value;
    const roll = rollSearch.value.trim();

    nameField.value = "";
    rollValueField.value = "";

    if (!selectedClass) {
      alert("আগে শ্রেণি নির্বাচন করুন।");
      return;
    }

    if (!roll) {
      alert("রোল নম্বর লিখুন।");
      return;
    }

    const { data, error } = await sb
      .from("students")
      .select("name,roll,class_name");

    if (error) {
      alert("তথ্য পাওয়া যায়নি: " + error.message);
      return;
    }

    const student = (data || []).find(s =>
      normalizeClass(s.class_name) === normalizeClass(selectedClass) &&
      String(s.roll).trim() === roll
    );

    if (!student) {
      alert("এই শ্রেণিতে এই রোলের শিক্ষার্থী পাওয়া যায়নি।");
      return;
    }

    nameField.value = student.name || "";
    rollValueField.value = student.roll;
    await checkDuplicateEntry();
  }

  searchButton.addEventListener("click", searchStudentByRoll);

  rollSearch.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      searchStudentByRoll();
    }
  });

  classField.addEventListener("change", () => {
    rollSearch.value = "";
    nameField.value = "";
    rollValueField.value = "";
  });

  
  // নম্বর গণনা
  function setSubjectTotal() {
    const subject = subjectField.value;
    const selectedClass = normalizeClass(classField.value);

    if (subject === "তথ্য ও যোগাযোগ প্রযুক্তি") {
      totalField.value = 50;
    } else if (
      subject === "কৃষিশিক্ষা" &&
      ["৯ম", "১০ম"].includes(selectedClass)
    ) {
      totalField.value = 100;
    } else if (
      subject === "কৃষিশিক্ষা" &&
      ["৬ষ্ঠ", "৭ম", "৮ম"].includes(selectedClass)
    ) {
      totalField.value = 50;
    } else {
      totalField.value = 100;
    }

    calculateExamMarks();
  }

subjectField.addEventListener("change", setSubjectTotal);

// নম্বর গণনা
function calculateExamMarks() {
  const subject = subjectField.value;
  const total = Number(totalField.value) || 0;

  const isICT = subject === "তথ্য ও যোগাযোগ প্রযুক্তি";
  const isAgriculture = subject === "কৃষিশিক্ষা";

  mcqLabel.style.display = isICT ? "" : "none";
  practicalLabel.style.display = isAgriculture ? "" : "none";

  mcqField.required = isICT;
  practicalField.required = isAgriculture;

  if (!isICT) mcqField.value = 0;
  if (!isAgriculture) practicalField.value = 0;

  const written = Number(writtenField.value) || 0;
  const mcq = Number(mcqField.value) || 0;
  const practical = Number(practicalField.value) || 0;

  const sum = written +
    (isICT ? mcq : 0) +
    (isAgriculture ? practical : 0);

  marksField.value = sum;

  writtenField.max = total;
  mcqField.max = total;
  practicalField.max = total;
  marksField.max = total;

  marksField.setCustomValidity(
    sum > total
      ? "মোট প্রাপ্ত নম্বর পূর্ণমানের বেশি হতে পারবে না।"
      : ""
  );
}

// নম্বর পরিবর্তন হলে পুনরায় হিসাব
[
  totalField,
  writtenField,
  mcqField,
  practicalField
].forEach(field => {
  field.addEventListener("input", calculateExamMarks);
  field.addEventListener("change", calculateExamMarks);
});

calculateExamMarks();

  
async function checkDuplicateEntry() {
  const checkNumber = ++duplicateCheckNumber;

  const className = classField.value;
  const roll = rollValueField.value.trim();
  const subject = subjectField.value;
  const examName = examNameField.value;
  const examYear = yearField.value;

  if (!className || !roll || !subject || !examName || !examYear) {
    duplicateStatus.textContent = "";
    saveButton.disabled = true;
    return;
  }

  duplicateStatus.style.color = "blue";
  duplicateStatus.textContent = "নম্বর যাচাই করা হচ্ছে...";
  saveButton.disabled = true;

  let query = sb
    .from("exams")
    .select("id")
    .eq("class_name", className)
    .eq("roll", Number(roll))
    .eq("subject", subject)
    .eq("exam_name", examName)
    .eq("exam_year", Number(examYear));

  if (editingExamId !== null) {
    query = query.neq("id", editingExamId);
  }

  const { data, error } = await query.limit(1);

  if (checkNumber !== duplicateCheckNumber) return;

  if (error) {
    duplicateStatus.style.color = "red";
    duplicateStatus.textContent = "নম্বর যাচাই করা যায়নি।";
    saveButton.disabled = true;
    return;
  }

  if (data && data.length > 0) {
    duplicateStatus.style.color = "red";
    duplicateStatus.textContent =
      "এই বিষয়ে নম্বর আগে থেকেই এন্ট্রি করা আছে।";
    saveButton.disabled = true;
  } else {
    duplicateStatus.style.color = "green";
    duplicateStatus.textContent =
      "এই বিষয়ে নম্বর এন্ট্রি করা যাবে।";
    saveButton.disabled = false;
  }
}

[
  classField,
  rollSearch,
  subjectField,
  examNameField,
  yearField
].forEach(field => {
  field.addEventListener("change", checkDuplicateEntry);
});
}
  
  // তথ্য সংরক্ষণ
  $("entry").onsubmit = async e => {
    e.preventDefault();

    let obj = Object.fromEntries(new FormData(e.target));

    for (let k of [
      "amount", "marks", "total_marks",
      "written_marks", "mcq_marks",
      "practical_marks", "quantity", "roll"
    ]) {
      if (obj[k] !== undefined && obj[k] !== "") {
        obj[k] = Number(obj[k]);
      }
    }

    
  // একই পরীক্ষা ও বিষয়ে দ্বিতীয়বার নম্বর সংরক্ষণ বন্ধ
if (key === "exams") {
  let query = sb
    .from("exams")
    .select("id")
    .eq("class_name", obj.class_name)
    .eq("roll", obj.roll)
    .eq("subject", obj.subject)
    .eq("exam_name", obj.exam_name)
    .eq("exam_year", obj.exam_year);

  // সংশোধনের সময় নিজের আগের রেকর্ড বাদ
  if (editingExamId !== null) {
    query = query.neq("id", editingExamId);
  }

  const { data: existing, error: checkError } =
    await query.limit(1);

  if (checkError) {
    alert("আগের নম্বর যাচাই করা যায়নি: " + checkError.message);
    return;
  }

  if (existing && existing.length > 0) {
    alert("এই পরীক্ষায় এই বিষয়ে নম্বর আগে থেকেই দেওয়া আছে।");
    return;
  }
}
// পরীক্ষার ফর্মের বৈধতা যাচাই
if (key === "exams") {
  if (!e.target.reportValidity()) return;

  if (!obj.roll || !obj.student_name) {
    alert("আগে শিক্ষার্থী খুঁজে বের করুন।");
    return;
  }
}
    // একবারই সংরক্ষণ হবে
    let error;

if (key === "exams" && editingExamId !== null) {
  // পুরোনো নম্বর সংশোধন
  const result = await sb
    .from("exams")
    .update(obj)
    .eq("id", editingExamId);

  error = result.error;

} else {
  // নতুন তথ্য সংরক্ষণ
  const result = await sb
    .from(key)
    .insert(obj);

  error = result.error;
}

    alert(error
      ? "সংরক্ষণ হয়নি: " + error.message
      : "তথ্য সংরক্ষণ হয়েছে"
    );

    if (!error) {
  e.target.reset();

  if (key === "exams") {
  editingExamId = null;

  const button = $("entry").querySelector('button:not([type="button"])');
  button.textContent = "নম্বর সংরক্ষণ করুন";
  button.disabled = true;

  $("examDuplicateStatus").textContent = "";
}

    await list(key);
}

};

$("refresh").onclick = () => list(key);

  $("searchStudent").addEventListener("input", e => {
    list(key, e.target.value);
  });

    await list(key);
};
// শিক্ষক আবেদন অনুমোদন বা বাতিল
async function updateTeacherApplication(id, status) {

  if (profile?.role !== "admin") {
    alert("শুধু অ্যাডমিন এই কাজ করতে পারবেন।");
    return;
  }

  const action = status === "approved" ? "অনুমোদন" : "বাতিল";

  if (!confirm("আপনি কি এই শিক্ষকের আবেদন " + action + " করতে চান?")) {
    return;
  }

  const { error } = await sb
    .from("teacher_applications")
    .update({ status: status })
    .eq("id", id);

  if (error) {
    alert("আপডেট হয়নি: " + error.message);
    return;
  }

  alert("শিক্ষকের আবেদন " + action + " করা হয়েছে।");

  await render();
}
window.updateTeacherApplication = updateTeacherApplication;
// অনুমোদিত শিক্ষকের অ্যাকাউন্ট তৈরির ফাংশন
async function createTeacherAccount(teacherId) {
  if (profile?.role !== "admin") {
    alert("শুধু অ্যাডমিন অ্যাকাউন্ট তৈরি করতে পারবেন।");
    return;
  }

  const password = prompt("শিক্ষকের জন্য প্রাথমিক পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর):");

  if (!password) return;

  if (password.length < 8) {
    alert("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
    return;
  }

  const { data: sessionData } = await sb.auth.getSession();
  const token = sessionData.session?.access_token;

  if (!token) {
    alert("অ্যাডমিন লগইন পাওয়া যায়নি।");
    return;
  }

  try {
    const response = await fetch(
      "https://muddy-feather-512b.koshbaidmadrasah.workers.dev",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token
        },
        body: JSON.stringify({
          action: "create_teacher_account",
          teacher_id: teacherId,
          password: password
        })
      }
    );

    const result = await response.json();

   if (!response.ok || !result.success) {
  alert(
    (result.error || "অ্যাকাউন্ট তৈরি হয়নি।") +
    "\nবিস্তারিত: " + (result.details || "বিস্তারিত পাওয়া যায়নি।")
  );
  return;
}

    alert("শিক্ষক অ্যাকাউন্ট তৈরি হয়েছে। শিক্ষক আইডি: " + result.teacher_id);
    await render();

  } catch (error) {
    alert("সংযোগ সমস্যা: " + error.message);
  }
}

window.createTeacherAccount = createTeacherAccount;
 // পরীক্ষার ফলাফল লোড ও তৈরি
async function loadExamResults() {
  const examName = $("resultExam").value;
  const examYear = $("resultYear").value;
  const className = $("resultClass").value;
  const resultTable = $("resultTable");

  if (!examName || !examYear || !className) {
    alert("পরীক্ষা, শিক্ষাবর্ষ ও শ্রেণি নির্বাচন করুন।");
    return;
  }

  resultTable.innerHTML = "<p>ফলাফল লোড হচ্ছে...</p>";

  const { data, error } = await sb
    .from("exams")
    .select("student_name,roll,class_name,subject,marks,total_marks,exam_name,exam_year")
    .eq("exam_name", examName)
    .eq("exam_year", Number(examYear))
    .eq("class_name", className);

  if (error) {
    resultTable.innerHTML =
      "<p>ফলাফল লোড হয়নি: " + esc(error.message) + "</p>";
    return;
  }

  if (!data || data.length === 0) {
    resultTable.innerHTML = "<p>এই পরীক্ষার কোনো ফলাফল পাওয়া যায়নি।</p>";
    return;
  }

  // শিক্ষার্থী অনুযায়ী নম্বর একত্র করা
  const students = {};

  data.forEach(row => {
    const key = String(row.roll) + "_" + row.student_name;

    if (!students[key]) {
      students[key] = {
        name: row.student_name,
        roll: row.roll,
        subjects: [],
        totalMarks: 0,
        fullMarks: 0
      };
    }

    const marks = Number(row.marks) || 0;
    const full = Number(row.total_marks) || 0;

    students[key].subjects.push({
      name: row.subject,
      marks,
      full
    });

    students[key].totalMarks += marks;
    students[key].fullMarks += full;
  });

  // গ্রেড ও GPA
  function getGrade(percent) {
    if (percent >= 80) return { grade: "A+", point: 5.00 };
    if (percent >= 70) return { grade: "A", point: 4.00 };
    if (percent >= 60) return { grade: "A-", point: 3.50 };
    if (percent >= 50) return { grade: "B", point: 3.00 };
    if (percent >= 40) return { grade: "C", point: 2.00 };
    if (percent >= 33) return { grade: "D", point: 1.00 };
    return { grade: "F", point: 0.00 };
  }

  const result = Object.values(students).map(student => {
    const percent = student.fullMarks
      ? (student.totalMarks / student.fullMarks) * 100
      : 0;

    const subjectGrades = student.subjects.map(subject => {
      const p = subject.full
        ? (subject.marks / subject.full) * 100
        : 0;
      return getGrade(p);
    });

    const failed = subjectGrades.some(g => g.point === 0);

    const gpa = failed
      ? 0
      : subjectGrades.reduce((sum, g) => sum + g.point, 0) /
        (subjectGrades.length || 1);

    return {
      ...student,
      percent,
      grade: getGrade(percent).grade,
      gpa: gpa.toFixed(2)
    };
  });

  // মোট নম্বর অনুযায়ী মেধাক্রম
  result.sort((a, b) => b.totalMarks - a.totalMarks);

  resultTable.innerHTML = `
    <h3>
      ${esc(className)} শ্রেণি -
      ${esc(examName)} পরীক্ষা -
      ${esc(examYear)}
    </h3>

    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            <th>মেধাক্রম</th>
            <th>শিক্ষার্থীর নাম</th>
            <th>রোল</th>
            <th>বিষয়ভিত্তিক নম্বর</th>
            <th>মোট প্রাপ্ত</th>
            <th>পূর্ণমান</th>
            <th>শতকরা</th>
            <th>গ্রেড</th>
            <th>GPA</th>
          </tr>
        </thead>
        <tbody>
          ${result.map((s, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${esc(s.name)}</td>
              <td>${esc(s.roll)}</td>
              <td>
                ${s.subjects.map(sub =>
                  `${esc(sub.name)}: ${sub.marks}/${sub.full}`
                ).join("<br>")}
              </td>
              <td>${s.totalMarks}</td>
              <td>${s.fullMarks}</td>
              <td>${s.percent.toFixed(2)}%</td>
              <td>${s.grade}</td>
              <td>${s.gpa}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}


 // অ্যাডমিনের পরীক্ষার নম্বর সংশোধন
async function editExam(id) {
  if (profile?.role !== "admin") {
    alert("শুধু অ্যাডমিন নম্বর সংশোধন করতে পারবেন।");
    return;
  }

  const { data, error } = await sb
    .from("exams")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    alert("নম্বরের তথ্য পাওয়া যায়নি: " + (error?.message || ""));
    return;
  }

  editingExamId = id;
 const formSaveButton = $("entry")?.querySelector('button:not([type="button"])');

if (formSaveButton) {
  formSaveButton.textContent = "সংশোধিত নম্বর আপডেট করুন";
  formSaveButton.disabled = false;
}
const fields = {
    class_name: "examClass",
    student_name: "examStudentName",
    roll: "examRollValue",
    exam_name: "examName",
    exam_year: "examYear",
    subject: "examSubject",
    total_marks: "examTotalMarks",
    written_marks: "writtenMarks",
    mcq_marks: "mcqMarks",
    practical_marks: "practicalMarks",
    marks: "examMarks"
  };

  for (const [column, elementId] of Object.entries(fields)) {
    const field = $(elementId);
    if (field && data[column] !== null && data[column] !== undefined) {
      field.value = data[column];
    }
  }

  $("examRollSearch").value = data.roll;
  $("examStudentName").value = data.student_name;

  alert("পুরোনো নম্বর ফর্মে আনা হয়েছে। সংশোধন করে সংরক্ষণ করুন।");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// তালিকা দেখানো
async function list(key, searchText = "") {
  const { data, error } = await sb
    .from(key)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = $("rows");

  if (error) {
    rows.innerHTML = `<p>${esc(error.message)}</p>`;
    return;
  }

  let filtered = (data || []).filter(r =>
    Object.values(r).some(v =>
      String(v ?? "").toLowerCase()
        .includes(searchText.toLowerCase())
    )
  );

  if (!filtered.length) {
    rows.innerHTML = "<p>কোনো তথ্য পাওয়া যায়নি।</p>";
    return;
  }

  const isAdmin = profile?.role === "admin";

  const columns = Object.keys(filtered[0])
    .filter(k => !["id", "created_at"].includes(k));

  rows.innerHTML = `
    <table>
      <thead>
        <tr>
          ${columns
            .map(k => `<th>${labels[k] || esc(k)}</th>`)
            .join("")}
          ${key === "exams" && isAdmin
            ? "<th>কাজ</th>"
            : ""}
        </tr>
      </thead>

      <tbody>
        ${filtered.map(r => `
          <tr>
            ${columns
              .map(k => `<td>${esc(r[k])}</td>`)
              .join("")}

            ${key === "exams" && isAdmin
              ? `<td>
                  <button type="button"
                    onclick="editExam(${Number(r.id)})">
                    সংশোধন
                  </button>
                </td>`
              : ""}
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

start();
