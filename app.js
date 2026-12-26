
const cfg = window.KOSBA_CONFIG || {};
console.log("CONFIG CHECK:", {
  configLoaded: !!window.KOSBA_CONFIG,
  urlLoaded: !!cfg.SUPABASE_URL,
  keyLoaded: !!cfg.SUPABASE_ANON_KEY,
  urlFormat: cfg.SUPABASE_URL?.startsWith("https://"),
  hasPasteText:
    cfg.SUPABASE_URL?.includes("PASTE_") ||
    cfg.SUPABASE_ANON_KEY?.includes("PASTE_")
});

const configured =
  cfg.SUPABASE_URL?.startsWith("https://") &&
  !cfg.SUPABASE_URL.includes("PASTE_") &&
  cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_ANON_KEY.includes("PASTE_");

const $ = id => document.getElementById(id);

let sb = null;
let profile = null;
let editingExamId = null;
let editingTextbookId = null;
let tab = "dashboard";
let editingId = null;
let attendanceView = "menu";

const modules = {
  students: ["শিক্ষার্থী", "name,father_name,mother_name,class_name,roll,phone,address,date_of_birth,guardian_phone"],
staff: ["শিক্ষক-কর্মচারী", "name,designation,phone,teacher_index,employment_type,is_active"],
  attendance: ["হাজিরা", "attendance_date,class_name,roll,status"],
  fees: ["ফি আদায়", "student_name,roll,fee_type,amount,paid_date"],
  exams: ["পরীক্ষার নম্বর", "student_name,roll,class_name,subject,marks,total_marks"],
results: ["পরীক্ষার ফলাফল", "exam_name,exam_year,class_name"],
  admissions: ["ভর্তি আবেদন", "application_no,name,father_name,mother_name,father_nid,mother_nid,birth_registration_no,date_of_birth,phone,father_phone,mother_phone,guardian_name,guardian_phone,class_name,address,previous_institution,previous_class,previous_registration_no,previous_passing_year,previous_group,status,approval_status"],

  
books: ["লাইব্রেরি", "title,author,quantity"],


textbooks: [
  "পাঠ্যবই ও সিলেবাস",
  "title,author,class_name,subject,academic_year"
],

continuousAssessments: [
  "ধারাবাহিক মূল্যায়ন",
  "student_name,roll,class_name,subject,marks,total_marks,exam_name,exam_year"
]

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
  photo_url: "ছবি",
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
student_id: "শিক্ষার্থী আইডি",
photo_path: "ছবি",
  guardian_phone: "অভিভাবকের মোবাইল",
  designation: "পদবি",
  teacher_index: "সরকারি শিক্ষক ইনডেক্স",
  employment_type: "চাকরির ধরন",
  is_active: "শিক্ষকের অবস্থা",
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
  console.log("START FUNCTION RUNNING");
 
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
  cfg.SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage
    }
  }
);

console.log("SUPABASE CLIENT CREATED:", !!sb);


    // সেশন পরিবর্তন হলে নিরাপদে পরীক্ষা
sb.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
    setTimeout(() => {
      loadSession();
    }, 0);
  }
});

await loadSession();
  } catch (error) {
    console.error("Start error:", error);
    msg("সফটওয়্যার চালু হয়নি: " + error.message);
  }
}
let isLoadingSession = false;
// লগইন সেশন
async function loadSession() {
  if (!sb || isLoadingSession) return;

  isLoadingSession = true;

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

 const { data: currentSession, error: sessionError } =
  await sb.auth.getSession();

if (sessionError || !currentSession.session) {
  alert("লগইন সেশন পাওয়া যায়নি। আবার লগইন করুন।");
  return;
}

const { data: updatedUser, error: passwordError } =
  await sb.auth.updateUser({
    password: newPassword,
    data: {
      must_change_password: false
    }
  });

if (passwordError) {
  alert("পাসওয়ার্ড পরিবর্তন হয়নি: " + passwordError.message);
  return;
}

 alert("আপনার নতুন পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।");

console.log(
  "UPDATED USER METADATA:",
  updatedUser.user?.user_metadata
);
}
   console.log("LOGIN USER ID:", session.user.id);
   console.log("AUTH SESSION:", session);
console.log("AUTH USER ID:", session.user.id);
const { data: userProfile, error: profileError } = await sb
      .from("profiles")
      .select("id,full_name,role")
      .eq("id", session.user.id)
      .single();
console.log("PROFILE DATA:", userProfile);
console.log("PROFILE ERROR:", profileError);
console.log("SESSION USER ID:", session.user.id);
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
    console.log("LOGIN ROLE:", profile?.role);
console.log("LOGIN TAB:", tab);

    await render();

    } catch (error) {
    console.error("Session error:", error);

    $("app").classList.add("hidden");
    $("login").classList.remove("hidden");

    msg("সেশন পরীক্ষা করতে সমস্যা হয়েছে: " + error.message);

  } finally {
    isLoadingSession = false;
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
  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email: loginId,
      password: password
    });

    if (error) {
      console.error("ADMIN LOGIN ERROR:", error);
      msg("লগইন ব্যর্থ: " + error.message);
      return;
    }

   console.log("ADMIN LOGIN SUCCESS:", data.user.id);

console.log("LOAD SESSION START");

await loadSession();

console.log("LOAD SESSION FINISHED");
  } catch (error) {
    console.error("ADMIN LOGIN CATCH:", error);
    msg("লগইন সমস্যা: " + error.message);
  }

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
  console.log("LOGIN ERROR DETAILS:", result);
  throw new Error(
    result.details || result.error || "শিক্ষক লগইন হয়নি।"
  );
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

  const formData = new FormData(form);

const obj = {
  application_no:
    "APP-" + Date.now() + "-" +
    Math.random().toString(36).slice(2, 6).toUpperCase(),

  full_name: String(formData.get("full_name") || "").trim(),
  phone: String(formData.get("phone") || "").trim(),
  email: String(formData.get("email") || "").trim().toLowerCase(),
  designation: String(formData.get("designation") || "").trim(),
  status: "pending"
};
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
// ছবি ছোট করে আপলোড
async function uploadStudentPhoto(file) {
  if (!file) return null;

  if (!file.type.startsWith("image/")) {
    throw new Error("শুধু ছবি আপলোড করা যাবে");
  }

  // ছবি ব্রাউজারে খোলা
  const image = await createImageBitmap(file);

  // ছবির সর্বোচ্চ দৈর্ঘ্য 1600 পিক্সেল
  const maxSize = 1600;
  const ratio = Math.min(
    1,
    maxSize / Math.max(image.width, image.height)
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * ratio);
  canvas.height = Math.round(image.height * ratio);

  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  // JPEG হিসেবে ছোট করা
  const compressedFile = await new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (blob) resolve(blob);
        else reject(new Error("ছবি ছোট করা যায়নি"));
      },
      "image/jpeg",
      0.82
    );
  });

  if (compressedFile.size > 2 * 1024 * 1024) {
    throw new Error("ছবির সাইজ ২ MB-এর মধ্যে আনা যায়নি");
  }

  const path =
    `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;

  const { error } = await sb.storage
    .from("student-photos")
    .upload(path, compressedFile, {
      contentType: "image/jpeg"
    });

  if (error) throw error;

  return path;
}
function formFor(key) {
// পাঠ্যবই ও সিলেবাস এন্ট্রি ফরম
if (key === "textbooks") {
  return `
    <form id="entry" data-table="textbooks">
      <div class="row">

        <label>শ্রেণি
          <select name="class_name" required>
            <option value="">শ্রেণি নির্বাচন করুন</option>
            ${["১ম","২য়","৩য়","৪র্থ","৫ম","৬ষ্ঠ","৭ম","৮ম","৯ম","১০ম"].map(x =>
              `<option value="${x}">${x}</option>`
            ).join("")}
          </select>
        </label>

        <label>বিভাগ
          <select name="group_name">
            <option value="সাধারণ">সাধারণ</option>
          </select>
        </label>

        <label>বিষয়
          <input name="subject" required placeholder="বিষয়ের নাম">
        </label>

        <label>বইয়ের নাম
          <input name="title" required placeholder="বইয়ের নাম লিখুন">
        </label>

        <label>লেখক
          <input name="author" placeholder="লেখকের নাম">
        </label>

        <label>শিক্ষাবর্ষ
          <select name="academic_year" id="textbookAcademicYear" required>
            <option value="">বিষয় নির্বাচন করুন</option>
          </select>
        </label>

      </div>
      <button>বই সংরক্ষণ করুন</button>
    </form>
  `;
}
  if (key === "exams") {
    return `
      <form id="entry" data-table="exams">
        <div class="row">

         <label>শ্রেণি নির্বাচন করুন
 <select id="examClass" name="class_name" required>
    <option value="">শ্রেণি নির্বাচন করুন</option>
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
    <option value="">আগে শ্রেণি নির্বাচন করুন</option>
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
  // সর্বশেষ নির্বাচিত শিক্ষার্থী শ্রেণি
const savedStudentClass =
  key === "students"
    ? localStorage.getItem("studentEntryClass") || ""
    : "";
  const cols = modules[key][1].split(",");
  const isStudentEditing = key === "students" && editingId !== null;
const staffCategoryField = key === "staff"
  ? `
    <label>কর্মচারীর শ্রেণি
      <select name="employment_category" required>
        <option value="">নির্বাচন করুন</option>
        <option value="teacher">শিক্ষক</option>
        <option value="fourth_class">৪র্থ শ্রেণীর কর্মচারী</option>
      </select>
    </label>
  `
  : "";
  const photoField = key === "students"
  ? `<label>শিক্ষার্থীর ছবি
      <input type="file" name="student_photo" accept="image/*">
    </label>`
  : key === "staff"
  ? `<label>শিক্ষক-কর্মচারীর ছবি
      <input type="file" name="staff_photo" accept="image/*">
    </label>`
  : "";
  return `<form id="entry" data-table="${key}">
    <div class="row">
  ${staffCategoryField}

  ${cols
  .filter(c => {
  if (key === "staff" && ["teacher_index", "is_active"].includes(c)) {
    return false;
  }

  if (
    isStudentEditing &&
    profile?.role === "office" &&
    ["class_name", "roll"].includes(c)
  ) {
    return false;
  }

  return true;
})
  .map(c => {
    if (key === "staff" && c === "employment_type") {
      return `
        <label>চাকরির ধরন
          <select name="employment_type" required>
            <option value="">নির্বাচন করুন</option>
            <option value="mpo">এমপিওভুক্ত</option>
            <option value="non_mpo">নন-এমপিও</option>
          </select>
        </label>
      `;
    }

   return `
  <label>${labels[c] || c}

    ${
      key === "students" && c === "class_name"
        ? `
         <select name="class_name" required
  onchange="localStorage.setItem('studentEntryClass', this.value)">
            <option value="">শ্রেণি নির্বাচন করুন</option>
           ${["১ম","২য়","৩য়","৪র্থ","৫ম","৬ষ্ঠ","৭ম","৮ম","৯ম","১০ম"].map(x =>
  `<option value="${x}" ${savedStudentClass === x ? "selected" : ""}>${x}</option>`
).join("")}
          </select>
        `
        : `
          <input name="${c}"
            ${["amount","marks","total_marks","quantity","roll"].includes(c) ? "type=number" : ""}
            ${["paid_date","attendance_date","date_of_birth"].includes(c) ? "type=date" : ""}
            ${key === "students"
              ? (["name", "roll"].includes(c) ? "required" : "")
              : (["name","title","amount","roll","class_name"].includes(c) ? "required" : "")
            }
          >
        `
    }

  </label>
`;
  }).join("")}
      ${photoField}
    </div>
    <button>সংরক্ষণ করুন</button>
  </form>`;
}

// শ্রেণি অনুযায়ী পাঠ্যবইয়ের শিক্ষাবর্ষ
function setupTextbookAcademicYear() {
  const classField = document.querySelector(
    '#entry[data-table="textbooks"] select[name="class_name"]'
  );
  const yearField = $("textbookAcademicYear");

  if (!classField || !yearField) return;

  function updateYears() {
    const className = normalizeClass(classField.value);

    let years = [];

    if (["৯ম", "১০ম"].includes(className)) {
      years = ["2025-2026", "2026-2027"];
    } else if (className) {
      years = ["2026", "2027"];
    }

    yearField.innerHTML =
      '<option value="">শিক্ষাবর্ষ নির্বাচন করুন</option>' +
      years.map(year =>
        `<option value="${year}">${year}</option>`
      ).join("");
  }

  classField.addEventListener("change", updateYears);
  updateYears();
}
// দৈনিক হাজিরা রিপোর্ট
async function showDailyReport() {
  const c = $("content");

  c.innerHTML = `
    <h2>দৈনিক হাজিরা রিপোর্ট</h2>

    <div class="row">
      <label>শ্রেণি নির্বাচন করুন
        <select id="dailyClass">
          <option value="">শ্রেণি নির্বাচন করুন</option>
        ${["১ম","২য়","৩য়","৪র্থ","৫ম","৬ষ্ঠ","৭ম","৮ম","৯ম","১০ম"].map(x =>
  `<option value="${x}">${x}</option>`
).join("")}
        </select>
      </label>

      <label>তারিখ নির্বাচন করুন
        <input type="date" id="dailyDate">
      </label>
    </div>

    <div class="actions">
      <button type="button" id="loadDailyReport">
        রিপোর্ট দেখুন
      </button>

      <button type="button" class="light" id="backDailyReport">
        ফিরে যান
      </button>
    </div>

    <div id="dailyReportResult" class="tablewrap"></div>
  `;

  $("backDailyReport").onclick = () => {
    attendanceView = "menu";
    render();
  };

  $("loadDailyReport").onclick = async () => {
    const className = $("dailyClass").value;
    const date = $("dailyDate").value;
    const result = $("dailyReportResult");

    if (!className || !date) {
      alert("শ্রেণি ও তারিখ নির্বাচন করুন।");
      return;
    }

    result.innerHTML = "<p>রিপোর্ট তৈরি হচ্ছে...</p>";

    const { data, error } = await sb
      .from("students")
      .select("id,name,roll")
      .eq("class_name", className)
      .order("roll");

    if (error) {
      result.textContent = "শিক্ষার্থী পাওয়া যায়নি: " + error.message;
      return;
    }

    const { data: attendance, error: attendanceError } = await sb
      .from("attendance")
      .select("student_id,status")
      .eq("class_name", className)
      .eq("attendance_date", date);

    if (attendanceError) {
      result.textContent = "হাজিরার তথ্য পাওয়া যায়নি: " + attendanceError.message;
      return;
    }

    const rows = (data || []).map(student => {
      const record = (attendance || []).find(
        a => Number(a.student_id) === Number(student.id)
      );

      return {
        ...student,
        status: record?.status || "not_marked"
      };
    });

    const present = rows.filter(r => r.status === "present").length;
    const absent = rows.filter(r => r.status === "absent").length;
    const leave = rows.filter(r => r.status === "leave").length;
    const notMarked = rows.filter(r => r.status === "not_marked").length;

    const totalStudents = rows.length;
    const attendancePercentage = totalStudents
      ? ((present / totalStudents) * 100).toFixed(1)
      : "0.0";

    const statusText = {
      present: "উপস্থিত",
      absent: "অনুপস্থিত",
      leave: "ছুটি",
      not_marked: "হাজিরা দেওয়া হয়নি"
    };

    result.innerHTML = `
      <h3>${esc(className)} শ্রেণি — ${esc(date)}</h3>

      <p>
        মোট শিক্ষার্থী: ${rows.length} |
        উপস্থিত: ${present} |
        অনুপস্থিত: ${absent} |
        ছুটি: ${leave} |
        হাজিরা দেওয়া হয়নি: ${notMarked}
      </p>

      <h3>উপস্থিতির হার: ${attendancePercentage}%</h3>

      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>রোল</th>
              <th>শিক্ষার্থীর নাম</th>
              <th>অবস্থা</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${esc(r.roll)}</td>
                <td>${esc(r.name)}</td>
                <td>${statusText[r.status] || r.status}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <button type="button" onclick="window.print()">
        রিপোর্ট প্রিন্ট করুন
      </button>
    `;
  };
}
// শিক্ষার্থী আইডি কার্ড তৈরির ব্যবস্থা
async function loadStudentIdCards() {
  const className = $("idCardClass").value;
  const result = $("studentIdCardResult");

  if (!className) {
    alert("শ্রেণি নির্বাচন করুন।");
    return;
  }

  result.innerHTML = "<p>শিক্ষার্থীদের তথ্য লোড হচ্ছে...</p>";

  const { data, error } = await sb
    .from("students")
   .select("student_id,name,father_name,mother_name,class_name,roll,photo_path")
    .eq("class_name", className)
    .eq("is_active", true)
    .order("roll");

  if (error) {
    result.textContent = "তথ্য পাওয়া যায়নি: " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    result.innerHTML = "<p>এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।</p>";
    return;
  }
  const studentsWithPhotos = await Promise.all(
  data.map(async student => {
    let photoUrl = "";

    if (student.photo_path) {
      const { data: photoData } = await sb.storage
        .from("student-photos")
        .createSignedUrl(student.photo_path, 3600);

      photoUrl = photoData?.signedUrl || "";
    }

    return { ...student, photoUrl };
  })
);
  result.innerHTML = `
  <button type="button" onclick="window.print()">
    সব আইডি কার্ড প্রিন্ট করুন
  </button>

  <div class="student-id-cards">
    ${studentsWithPhotos.map(student => `
      <div class="student-id-card">
<div class="student-card-logo">
  <img src="../images/logo.png" alt="মাদ্রাসার লোগো">
</div>
        <h3>কসবা ইসলামিয়া দাখিল মাদ্রাসা</h3>
        <p>EIIN: 131805</p>
        <p class="school-address">
  কসবা, লিপাইগঞ্জ, নবীগঞ্জ, হবিগঞ্জ
</p>

        <div class="student-card-photo">
          ${
            student.photoUrl
              ? `<img src="${student.photoUrl}" alt="শিক্ষার্থীর ছবি">`
              : `<p>ছবি নেই</p>`
          }
        </div>

        <hr>

        <p>শিক্ষার্থীর নাম: ${esc(student.name || "")}</p>
        <p>পিতার নাম: ${esc(student.father_name || "")}</p>
        <p>মাতার নাম: ${esc(student.mother_name || "")}</p>
        <p>শ্রেণি: ${esc(student.class_name || "")}</p>
        <p>রোল: ${esc(student.roll || "")}</p>
        <p>শিক্ষার্থী আইডি: ${esc(student.student_id || "")}</p>
       <div style="
  display:block;
  width:100%;
  margin-top:35px;
  padding-top:15px;
  text-align:right;
  visibility:visible;
">
  <div style="
    display:inline-block;
    width:120px;
    border-top:1px solid black;
  "></div>
  <p style="
    text-align:right;
    font-size:12px;
    margin-top:5px;
  ">অধ্যক্ষের স্বাক্ষর</p>
</div>

      </div>
    `).join("")}
  </div>
`;
}
// মাসিক হাজিরা রিপোর্ট
async function showMonthlyReport() {
  const c = $("content");

  c.innerHTML = `
    <h2>মাসিক হাজিরা রিপোর্ট</h2>

    <div class="actions">
      <label>শ্রেণি
        <select id="reportClass">
          <option value="">শ্রেণি নির্বাচন করুন</option>
          <option value="১ম">১ম</option>
          <option value="২য়">২য়</option>
          <option value="৩য়">৩য়</option>
          <option value="৪র্থ">৪র্থ</option>
          <option value="৫ম">৫ম</option>
          <option value="৬ষ্ঠ">৬ষ্ঠ</option>
          <option value="৭ম">৭ম</option>
          <option value="৮ম">৮ম</option>
          <option value="৯ম">৯ম</option>
          <option value="১০ম">১০ম</option>
        </select>
      </label>

      <label>মাস
        <input type="month" id="reportMonth"
          value="${new Date().toISOString().slice(0, 7)}">
      </label>

      <button id="loadMonthlyReport">রিপোর্ট দেখুন</button>
      <button class="light" id="backAttendance">ফিরে যান</button>
    </div>

    <div id="monthlyReportResult"></div>
  `;

  $("backAttendance").onclick = () => {
    attendanceView = "menu";
    render();
  };
  // শিক্ষকের বরাদ্দকৃত শ্রেণি লোড
  const attendanceClassSelect = $("attendanceClass");

  const allClasses = [
    "১ম", "২য়", "৩য়", "৪র্থ", "৫ম",
    "৬ষ্ঠ", "৭ম", "৮ম", "৯ম", "১০ম"
  ];

  let allowedClasses = allClasses;

  if (profile?.role === "teacher") {
    const { data: assigned, error: assignedError } = await sb
      .from("teacher_classes")
      .select("class_name")
      .eq("profile_id", profile.id);

    if (assignedError) {
      alert("বরাদ্দকৃত শ্রেণি পাওয়া যায়নি: " + assignedError.message);
      return;
    }

    allowedClasses = (assigned || []).map(item => item.class_name);
  }

  allowedClasses.forEach(className => {
    const option = document.createElement("option");
    option.value = className;
    option.textContent = className;
    attendanceClassSelect.appendChild(option);
  });
  $("loadMonthlyReport").onclick = async () => {
    const className = $("reportClass").value;
    const month = $("reportMonth").value;
    const result = $("monthlyReportResult");

    if (!className || !month) {
      alert("শ্রেণি ও মাস নির্বাচন করুন।");
      return;
    }

    const startDate = month + "-01";
    const [year, monthNumber] = month.split("-").map(Number);
    const endDate = new Date(year, monthNumber, 0)
      .toISOString().slice(0, 10);

    result.innerHTML = "<p>রিপোর্ট তৈরি হচ্ছে...</p>";

    const { data: students, error: studentError } = await sb
      .from("students")
      .select("id,name,roll,class_name")
      .eq("class_name", className)
      .order("roll");

    if (studentError) {
      result.textContent = "শিক্ষার্থী তালিকা পাওয়া যায়নি: " + studentError.message;
      return;
    }

    const { data: attendance, error: attendanceError } = await sb
      .from("attendance")
      .select("student_id,attendance_date,status")
      .eq("class_name", className)
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate);

    if (attendanceError) {
      result.textContent = "হাজিরার তথ্য পাওয়া যায়নি: " + attendanceError.message;
      return;
    }

    const rows = (students || []).map(student => {
      const records = (attendance || []).filter(
        a => Number(a.student_id) === Number(student.id)
      );

      const present = records.filter(a => a.status === "present").length;
      const absent = records.filter(a => a.status === "absent").length;
      const leave = records.filter(a => a.status === "leave").length;
      const total = records.length;
      const percentage = total
        ? ((present / total) * 100).toFixed(1)
        : "0.0";

      return {
        name: student.name,
        roll: student.roll,
        total,
        present,
        absent,
        leave,
        percentage
      };
    });

    result.innerHTML = `
      <h3>${esc(className)} শ্রেণি — ${esc(month)}</h3>

      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>রোল</th>
              <th>শিক্ষার্থীর নাম</th>
              <th>মোট হাজিরা এন্ট্রি</th>
              <th>উপস্থিত</th>
              <th>অনুপস্থিত</th>
              <th>ছুটি</th>
              <th>উপস্থিতির হার</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${esc(r.roll)}</td>
                <td>${esc(r.name)}</td>
                <td>${r.total}</td>
                <td>${r.present}</td>
                <td>${r.absent}</td>
                <td>${r.leave}</td>
                <td>${r.percentage}%</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <button onclick="window.print()">রিপোর্ট প্রিন্ট করুন</button>
    `;
  };
}
// শিক্ষার্থীর ব্যক্তিগত হাজিরা রিপোর্ট
async function showStudentAttendanceReport() {
  const c = $("content");

  c.innerHTML = `
    <h2>শিক্ষার্থীর ব্যক্তিগত হাজিরা রিপোর্ট</h2>

    <div class="row">
      <label>শ্রেণি
        <select id="studentReportClass">
          <option value="">শ্রেণি নির্বাচন করুন</option>
          <option value="১ম">১ম</option>
          <option value="২য়">২য়</option>
          <option value="৩য়">৩য়</option>
          <option value="৪র্থ">৪র্থ</option>
          <option value="৫ম">৫ম</option>
          <option value="৬ষ্ঠ">৬ষ্ঠ</option>
          <option value="৭ম">৭ম</option>
          <option value="৮ম">৮ম</option>
          <option value="৯ম">৯ম</option>
          <option value="১০ম">১০ম</option>
        </select>
      </label>

      <label>রোল নম্বর
        <input type="number" id="studentReportRoll"
          placeholder="রোল লিখুন">
      </label>

      <label>মাস
        <input type="month" id="studentReportMonth"
          value="${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,"0")}">
      </label>

      <button id="loadStudentReport">রিপোর্ট দেখুন</button>
      <button class="light" id="backStudentReport">ফিরে যান</button>
    </div>

    <div id="studentAttendanceResult"></div>
  `;

  $("backStudentReport").onclick = () => {
    attendanceView = "menu";
    render();
  };

  $("loadStudentReport").onclick = async () => {
    const className = $("studentReportClass").value;
    const roll = $("studentReportRoll").value.trim();
    const month = $("studentReportMonth").value;
    const result = $("studentAttendanceResult");

    if (!className || !roll || !month) {
      alert("শ্রেণি, রোল ও মাস নির্বাচন করুন।");
      return;
    }

    result.innerHTML = "<p>রিপোর্ট তৈরি হচ্ছে...</p>";

    const { data: students, error: studentError } = await sb
      .from("students")
      .select("id,name,roll,class_name")
      .eq("class_name", className)
      .eq("roll", Number(roll));

    if (studentError || !students || !students.length) {
      result.textContent = "এই শ্রেণিতে শিক্ষার্থী পাওয়া যায়নি।";
      return;
    }

    const student = students[0];

    const [year, monthNumber] = month.split("-").map(Number);
    const lastDay = new Date(year, monthNumber, 0).getDate();

    const startDate = `${month}-01`;
    const endDate = `${year}-${String(monthNumber).padStart(2,"0")}-${String(lastDay).padStart(2,"0")}`;

    const { data: records, error } = await sb
      .from("attendance")
      .select("attendance_date,status")
      .eq("student_id", student.id)
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate)
      .order("attendance_date");

    if (error) {
      result.textContent = "হাজিরার তথ্য পাওয়া যায়নি: " + error.message;
      return;
    }

    const present = (records || []).filter(r => r.status === "present").length;
    const absent = (records || []).filter(r => r.status === "absent").length;
    const leave = (records || []).filter(r => r.status === "leave").length;
    const total = (records || []).length;

    const percentage = total
      ? ((present / total) * 100).toFixed(1)
      : "0.0";

    result.innerHTML = `
      <h3>শিক্ষার্থীর তথ্য</h3>
      <p>নাম: ${esc(student.name)}</p>
      <p>শ্রেণি: ${esc(student.class_name)}</p>
      <p>রোল: ${esc(student.roll)}</p>
      <p>মাস: ${esc(month)}</p>

      <h3>মাসিক হাজিরার হিসাব</h3>
      <p>মোট হাজিরা এন্ট্রি: ${total}</p>
      <p>উপস্থিত: ${present}</p>
      <p>অনুপস্থিত: ${absent}</p>
      <p>ছুটি: ${leave}</p>
      <h3>উপস্থিতির হার: ${percentage}%</h3>

      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>তারিখ</th>
              <th>অবস্থা</th>
            </tr>
          </thead>
          <tbody>
            ${(records || []).map(r => `
              <tr>
                <td>${esc(r.attendance_date)}</td>
                <td>${
                  r.status === "present" ? "উপস্থিত" :
                  r.status === "absent" ? "অনুপস্থিত" :
                  r.status === "leave" ? "ছুটি" : "অন্যান্য"
                }</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <button onclick="window.print()">রিপোর্ট প্রিন্ট করুন</button>
    `;
  };
}
// মূল পৃষ্ঠা
async function render() {
  console.log("RENDER STARTED");
console.log("CURRENT TAB:", tab);
console.log("PROFILE ROLE:", profile?.role);
  const c = $("content");
  // শিক্ষার্থী আইডি কার্ড
if (tab === "studentIdCards") {
 if (!["admin", "office"].includes(profile?.role)) {
  alert("শুধু অ্যাডমিন ও অফিস সহকারী নম্বর সংশোধন করতে পারবেন।");
  return;
}

  c.innerHTML = `
    <h2>শিক্ষার্থী আইডি কার্ড</h2>

    <label>শ্রেণি নির্বাচন করুন
      <select id="idCardClass">
        <option value="">শ্রেণি নির্বাচন করুন</option>
        <option value="১ম">১ম</option>
        <option value="২য়">২য়</option>
        <option value="৩য়">৩য়</option>
        <option value="৪র্থ">৪র্থ</option>
        <option value="৫ম">৫ম</option>
        <option value="৬ষ্ঠ">৬ষ্ঠ</option>
        <option value="৭ম">৭ম</option>
        <option value="৮ম">৮ম</option>
        <option value="৯ম">৯ম</option>
        <option value="১০ম">১০ম</option>
      </select>
    </label>

    <button id="loadStudentIdCards">
      কার্ড তৈরি করুন
    </button>

    <div id="studentIdCardResult"></div>
  `;
    $("loadStudentIdCards").onclick = loadStudentIdCards;

  return;
}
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
  // শিক্ষকের নিজের বরাদ্দকৃত শ্রেণি ও শিক্ষার্থী তালিকা
if (tab === "teacherClasses" && profile?.role === "teacher") {

  c.innerHTML = `
    <h2>আমার দায়িত্বপ্রাপ্ত শ্রেণি</h2>
    <div id="myAssignedClasses">শ্রেণি লোড হচ্ছে...</div>
    <div id="myClassStudents"></div>
  `;

  const { data: assignments, error } = await sb
    .from("teacher_classes")
    .select("class_name")
    .eq("profile_id", profile.id);

  const classBox = $("myAssignedClasses");

  if (error) {
    classBox.textContent =
      "শ্রেণি পাওয়া যায়নি: " + error.message;
    return;
  }

  if (!assignments || assignments.length === 0) {
    classBox.innerHTML = "<p>আপনাকে এখনো কোনো শ্রেণি বরাদ্দ দেওয়া হয়নি।</p>";
    return;
  }

  classBox.innerHTML = assignments.map(item => `
    <button type="button"
      class="myAssignedClass"
      data-class="${esc(item.class_name)}">
      ${esc(item.class_name)} শ্রেণি
    </button>
  `).join(" ");

  classBox.addEventListener("click", async e => {

    const button = e.target.closest(".myAssignedClass");
    if (!button) return;

    const className = button.dataset.class;
    const studentBox = $("myClassStudents");

    studentBox.innerHTML =
      `<p>${esc(className)} শ্রেণির শিক্ষার্থী লোড হচ্ছে...</p>`;

    const { data: students, error: studentError } = await sb
      .from("students")
      .select("id,name,roll,class_name")
      .eq("class_name", className)
      .eq("is_active", true)
      .order("roll");

    if (studentError) {
      studentBox.textContent =
        "শিক্ষার্থী পাওয়া যায়নি: " + studentError.message;
      return;
    }

    if (!students || students.length === 0) {
      studentBox.innerHTML =
        "<p>এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।</p>";
      return;
    }

    studentBox.innerHTML = `
      <h3>${esc(className)} শ্রেণির শিক্ষার্থী তালিকা</h3>
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>ক্রমিক</th>
              <th>রোল</th>
              <th>শিক্ষার্থীর নাম</th>
            </tr>
          </thead>
          <tbody>
            ${students.map((s, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${esc(s.roll)}</td>
                <td>${esc(s.name)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  });

  return;
}
  // শিক্ষক শ্রেণি বরাদ্দ
if (tab === "teacherClasses") {

  if (profile?.role !== "admin") {
    c.innerHTML = "<p>শুধু অ্যাডমিন শ্রেণি বরাদ্দ করতে পারবেন।</p>";
    return;
  }

  c.innerHTML = `
    <h2>শিক্ষক শ্রেণি বরাদ্দ</h2>
    <p>শিক্ষক নির্বাচন করে একাধিক শ্রেণি বরাদ্দ দিন।</p>

    <label>শিক্ষক নির্বাচন
      <select id="assignTeacher">
        <option value="">শিক্ষক নির্বাচন করুন</option>
      </select>
    </label>

    <label>দায়িত্বপ্রাপ্ত শ্রেণি
      <select id="assignClasses" multiple size="10">
        <option value="১ম">১ম শ্রেণি</option>
        <option value="২য়">২য় শ্রেণি</option>
        <option value="৩য়">৩য় শ্রেণি</option>
        <option value="৪র্থ">৪র্থ শ্রেণি</option>
        <option value="৫ম">৫ম শ্রেণি</option>
        <option value="৬ষ্ঠ">৬ষ্ঠ শ্রেণি</option>
        <option value="৭ম">৭ম শ্রেণি</option>
        <option value="৮ম">৮ম শ্রেণি</option>
        <option value="৯ম">৯ম শ্রেণি</option>
        <option value="১০ম">১০ম শ্রেণি</option>
      </select>
    </label>

    <button id="saveTeacherClasses">শ্রেণি বরাদ্দ সংরক্ষণ</button>
    <div id="teacherClassMessage"></div>
        <hr>

    <h3>শিক্ষকভিত্তিক শ্রেণি বরাদ্দ তালিকা</h3>

    <div id="teacherClassList">
      তালিকা লোড হচ্ছে...
    </div>
  `;

  const teacherSelect = $("assignTeacher");
  const classSelect = $("assignClasses");
  const message = $("teacherClassMessage");

  const { data: teachers, error } = await sb
    .from("profiles")
    .select("id, full_name, teacher_id")
    .eq("role", "teacher")
    .order("full_name");

  if (error) {
    message.textContent = "শিক্ষক তালিকা পাওয়া যায়নি: " + error.message;
    return;
  }

  (teachers || []).forEach(t => {
    const option = document.createElement("option");
    option.value = t.id;
    option.textContent = `${t.full_name} (${t.teacher_id || ""})`;
    teacherSelect.appendChild(option);
  });

  async function loadAssignedClasses() {
    const teacherId = teacherSelect.value;

    [...classSelect.options].forEach(option => {
      option.selected = false;
    });

    message.textContent = "";

    if (!teacherId) return;

    const { data, error } = await sb
      .from("teacher_classes")
      .select("class_name")
      .eq("profile_id", teacherId);

    if (error) {
      message.textContent = "বরাদ্দকৃত শ্রেণি পাওয়া যায়নি: " + error.message;
      return;
    }

    const assigned = (data || []).map(row => row.class_name);

    [...classSelect.options].forEach(option => {
      option.selected = assigned.includes(option.value);
    });
  }

  teacherSelect.addEventListener("change", loadAssignedClasses);
    // সব শিক্ষকের শ্রেণি বরাদ্দ তালিকা
  async function loadTeacherClassList() {
    const listBox = $("teacherClassList");

    listBox.innerHTML = "তালিকা লোড হচ্ছে...";

    const { data: assignments, error: assignError } = await sb
      .from("teacher_classes")
      .select("profile_id, class_name");

    if (assignError) {
      listBox.textContent =
        "শ্রেণি বরাদ্দ তালিকা পাওয়া যায়নি: " + assignError.message;
      return;
    }

    const teacherMap = new Map();

    (teachers || []).forEach(t => {
      teacherMap.set(t.id, {
        name: t.full_name,
        teacherId: t.teacher_id || "",
        classes: []
      });
    });

    (assignments || []).forEach(row => {
      if (teacherMap.has(row.profile_id)) {
        teacherMap.get(row.profile_id).classes.push(row.class_name);
      }
    });

    const rows = [...teacherMap.values()];

    listBox.innerHTML = `
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>ক্রমিক</th>
              <th>শিক্ষকের নাম</th>
              <th>শিক্ষক আইডি</th>
              <th>দায়িত্বপ্রাপ্ত শ্রেণি</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((t, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${esc(t.name)}</td>
                <td>${esc(t.teacherId)}</td>
                <td>
                  ${t.classes.length
                    ? esc(t.classes.join(", "))
                    : "কোনো শ্রেণি বরাদ্দ নেই"}
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  await loadTeacherClassList();

  $("saveTeacherClasses").onclick = async () => {
    const teacherId = teacherSelect.value;

    if (!teacherId) {
      alert("আগে শিক্ষক নির্বাচন করুন।");
      return;
    }

    const selectedClasses = [...classSelect.selectedOptions]
      .map(option => option.value);

    const { error: deleteError } = await sb
      .from("teacher_classes")
      .delete()
      .eq("profile_id", teacherId);

    if (deleteError) {
      message.textContent = "পুরোনো বরাদ্দ সরানো যায়নি: " + deleteError.message;
      return;
    }

    if (selectedClasses.length > 0) {
      const rows = selectedClasses.map(className => ({
        profile_id: teacherId,
        class_name: className
      }));

      const { error: insertError } = await sb
        .from("teacher_classes")
        .insert(rows);

      if (insertError) {
        message.textContent = "শ্রেণি সংরক্ষণ হয়নি: " + insertError.message;
        return;
      }
    }

    message.textContent = "শ্রেণি বরাদ্দ সফলভাবে সংরক্ষণ হয়েছে।";
    await loadTeacherClassList();
  };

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
             <th>আবেদন নম্বর</th>
<th>স্থায়ী শিক্ষক আইডি</th>
<th>নাম</th>
              <th>মোবাইল</th>
<th>Gmail</th>
<th>পদবি</th>
<th>অবস্থা</th>
<th>কাজ</th>
            </tr>
          </thead>

          <tbody>
            ${data.map(t => `
              <tr>
               <td>${esc(t.application_no || "")}</td>
<td>${esc(t.teacher_id || "অনুমোদনের অপেক্ষায়")}</td>
<td>${esc(t.full_name)}</td>
               <td>${esc(t.phone)}</td>
<td>${esc(t.email || "")}</td>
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

    <button class="light" onclick="resetTeacherPassword('${esc(t.teacher_id)}')">
      পাসওয়ার্ড পরিবর্তন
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
  // নিষ্ক্রিয় শিক্ষার্থীদের তালিকা
if (tab === "inactiveStudents") {
  if (profile?.role !== "admin") {
    c.innerHTML = "<p>শুধুমাত্র অ্যাডমিন এই তালিকা দেখতে পারবেন।</p>";
    return;
  }

  c.innerHTML = `
    <h2>নিষ্ক্রিয় শিক্ষার্থী</h2>
    <button type="button" onclick="tab='students'; render()">
      সক্রিয় শিক্ষার্থী
    </button>
    <div id="rows" class="tablewrap"></div>
  `;

  await list("students", "", false);
  return;
}
  
  if (tab === "inactiveStaff") {
  if (profile?.role !== "admin") {
    c.innerHTML = "<p>শুধুমাত্র অ্যাডমিন এই তালিকা দেখতে পারবেন।</p>";
    return;
  }

  c.innerHTML = `
    <h2>নিষ্ক্রিয় শিক্ষক-কর্মচারী</h2>
    <div id="rows" class="tablewrap"></div>
  `;

  await list("staff", "", false);
  return;
}

const key = tab;
console.log("CURRENT TAB:", tab);
console.log("CURRENT PROFILE ROLE:", profile?.role);

if (tab === "attendance" && attendanceView === "report") {
  showMonthlyReport();
  return;
}

if (tab === "attendance" && attendanceView === "dailyReport") {
  showDailyReport();
  return;
}
if (tab === "attendance" && attendanceView === "studentReport") {
  showStudentAttendanceReport();
  return;
}

if (tab === "attendance" && attendanceView === "entry") {
  c.innerHTML = `
    <h2>নতুন হাজিরা</h2>

    <div class="row">
      <label>শ্রেণি নির্বাচন করুন
        <select id="attendanceClass">
          <option value="">শ্রেণি নির্বাচন করুন</option>
        </select>
      </label>

      <label>তারিখ
        <input type="date" id="attendanceDate"
          value="${new Date().toISOString().slice(0,10)}">
      </label>

      <button type="button" id="loadAttendanceStudents">
        শিক্ষার্থী দেখুন
      </button>
    </div>

    <div id="attendanceStudentRows"></div>

    <div class="actions">
      <button type="button" id="saveAttendance">
        হাজিরা সংরক্ষণ করুন
      </button>
      <button type="button" class="light" id="backAttendance">
        ফিরে যান
      </button>
    </div>
  `;

  $("backAttendance").onclick = () => {
    attendanceView = "menu";
    render();
  };

  $("loadAttendanceStudents").onclick = async () => {
    const className = $("attendanceClass").value;
    if (
  profile?.role === "teacher" &&
  !allowedClasses.includes(className)
) {
  alert("এই শ্রেণিতে হাজিরা দেওয়ার অনুমতি আপনার নেই।");
  return;
}
    const box = $("attendanceStudentRows");

    if (!className) {
      alert("আগে শ্রেণি নির্বাচন করুন।");
      return;
    }

    const { data, error } = await sb
      .from("students")
      .select("id,name,roll,class_name")
      .eq("class_name", className)
.eq("is_active", true)
.order("roll");
      console.log("হাজিরার নির্বাচিত শ্রেণি:", className);
console.log("হাজিরার শিক্ষার্থী তালিকা:", data);
console.log("শিক্ষার্থীর সংখ্যা:", data?.length);
console.log("হাজিরার কুয়েরির ত্রুটি:", error);

    if (error) {
      alert("শিক্ষার্থী পাওয়া যায়নি: " + error.message);
      return;
    }

    if (!data || !data.length) {
      box.innerHTML = "<p>এই শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি।</p>";
      return;
    }

    box.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>রোল</th>
            <th>শিক্ষার্থীর নাম</th>
            <th>হাজিরা</th>
          </tr>
        </thead>
        <tbody>
          ${data.map(s => `
            <tr data-student-id="${esc(s.id)}"
                data-roll="${esc(s.roll)}">
              <td>${esc(s.roll)}</td>
              <td>${esc(s.name)}</td>
              <td>
                <select class="attendanceStatus">
                  <option value="present">উপস্থিত</option>
                  <option value="absent">অনুপস্থিত</option>
                  <option value="leave">ছুটি</option>
                </select>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  };

  $("saveAttendance").onclick = async () => {
    const className = $("attendanceClass").value;
    const date = $("attendanceDate").value;
    const rows = [...document.querySelectorAll(
      "#attendanceStudentRows tbody tr"
    )];

    if (!className || !date || !rows.length) {
      alert("আগে শ্রেণি নির্বাচন করে শিক্ষার্থীদের তালিকা আনুন।");
      return;
    }

    const records = rows.map(row => ({
  student_id: Number(row.dataset.studentId),
  attendance_date: date,
  class_name: className,
  roll: Number(row.dataset.roll),
  status: row.querySelector(".attendanceStatus").value
}));

    const { error } = await sb.from("attendance").upsert(records, {
  onConflict: "student_id,attendance_date"
});

    if (error) {
      alert("হাজিরা সংরক্ষণ হয়নি: " + error.message);
      console.error(error);
      return;
    }

    alert("হাজিরা সফলভাবে সংরক্ষণ হয়েছে।");
  };

  return;
}

  if (tab === "attendance" && attendanceView === "menu") {
    c.innerHTML = `
      <h2>হাজিরা ব্যবস্থাপনা</h2>
      <div class="actions">
        <button id="newAttendance">নতুন হাজিরা</button>
        <button id="monthlyReport" class="light">মাসিক রিপোর্ট</button>
        <button id="newReport" class="light">নতুন রিপোর্ট</button>
        <button id="studentReport" class="light">
  শিক্ষার্থীর ব্যক্তিগত রিপোর্ট
</button>
      </div>
    `;

    const newAttendanceBtn = $("newAttendance");
if (newAttendanceBtn) {
  newAttendanceBtn.onclick = () => {
    attendanceView = "entry";
    render();
  };
}

const monthlyReportBtn = $("monthlyReport");
if (monthlyReportBtn) {
  monthlyReportBtn.onclick = () => {
    attendanceView = "report";
    render();
  };
}

   const newReportBtn = $("newReport");
if (newReportBtn) {
  newReportBtn.onclick = () => {
    attendanceView = "dailyReport";
    render();
  };
}

const studentReportBtn = $("studentReport");
if (studentReportBtn) {
  studentReportBtn.onclick = () => {
    attendanceView = "studentReport";
    render();
  };
}

    return;
  }
  
const isTeacher = profile?.role === "teacher";

c.innerHTML = `
  <h2>${modules[key][0]} ব্যবস্থাপনা</h2>

  ${key === "students" && profile?.role === "admin" ? `
  <div class="actions">
    <button type="button" id="showActiveStudents">
      সক্রিয় শিক্ষার্থী
    </button>

    <button type="button" class="light" id="showInactiveStudents">
      নিষ্ক্রিয় শিক্ষার্থী
    </button>
  </div>
` : ""}

${key === "staff" && profile?.role === "admin" ? `
  <div class="actions">
    <button type="button" id="showActiveStaff">
      সক্রিয় শিক্ষক-কর্মচারী
    </button>

    <button type="button" class="light" id="showInactiveStaff">
      নিষ্ক্রিয় শিক্ষক-কর্মচারী
    </button>
  </div>
` : ""}

  ${key === "staff" && isTeacher ? `
    <p>শিক্ষক-কর্মচারীদের তালিকা (শুধু দেখার অনুমতি)</p>
  ` : formFor(key)}

  <div class="actions">
  ${key === "exams" ? `
    <select id="examListClass" style="min-width:140px;">
      <option value="">সব শ্রেণি</option>
      ${["১ম","২য়","৩য়","৪র্থ","৫ম","৬ষ্ঠ","৭ম","৮ম","৯ম","১০ম"].map(x =>
        `<option value="${x}">${x}</option>`
      ).join("")}
    </select>
  ` : ""}

  <input id="searchStudent" type="text"
    placeholder="নাম, রোল, শ্রেণি বা প্রয়োজনীয় তথ্য দিয়ে খুঁজুন">

  <button type="button" class="light" id="refresh">
    তালিকা রিফ্রেশ
  </button>
</div>

  <div id="rows" class="tablewrap"></div>
`;
  if (key === "students" && profile?.role === "admin") {
  const activeBtn = $("showActiveStudents");
  const inactiveBtn = $("showInactiveStudents");

  if (activeBtn) {
    activeBtn.onclick = () => list("students", "", true);
  }

  if (inactiveBtn) {
    inactiveBtn.onclick = () => list("students", "", false);
  }
}
// সক্রিয় ও নিষ্ক্রিয় শিক্ষক-কর্মচারী
if (key === "staff" && profile?.role === "admin") {
  const activeBtn = $("showActiveStaff");
  const inactiveBtn = $("showInactiveStaff");

  if (activeBtn) {
    activeBtn.onclick = () => list("staff", "", true);
  }

  if (inactiveBtn) {
    inactiveBtn.onclick = () => list("staff", "", false);
  }
}
// পাঠ্যবইয়ের শিক্ষাবর্ষ চালু
if (key === "textbooks") {
  setupTextbookAcademicYear();
}
// পরীক্ষার শিক্ষার্থী তালিকা ও নম্বর গণনা
if (key === "exams") {

  const classField = $("examClass");
  // শিক্ষকের দায়িত্বপ্রাপ্ত শ্রেণি পরীক্ষার তালিকায় দেখানো
async function loadExamClasses() {
  classField.innerHTML =
    '<option value="">শ্রেণি নির্বাচন করুন</option>';

  const allClasses = [
    "১ম", "২য়", "৩য়", "৪র্থ", "৫ম",
    "৬ষ্ঠ", "৭ম", "৮ম", "৯ম", "১০ম"
  ];

  let allowedClasses = allClasses;

  if (profile?.role === "teacher") {
    const { data, error } = await sb
      .from("teacher_classes")
      .select("class_name")
      .eq("profile_id", profile.id);

    if (error) {
      alert("দায়িত্বপ্রাপ্ত শ্রেণি লোড হয়নি: " + error.message);
      return;
    }

    allowedClasses = (data || []).map(
      item => item.class_name
    );
  }

  allowedClasses.forEach(className => {
    const option = document.createElement("option");
    option.value = className;
    option.textContent = className;
    classField.appendChild(option);
  });
}

await loadExamClasses();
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

  const classes = {
    "১ম": ["১ম", "প্রথম", "1", "one"],
    "২য়": ["২য়", "দ্বিতীয়", "2", "two"],
    "৩য়": ["৩য়", "তৃতীয়", "3", "three"],
    "৪র্থ": ["৪র্থ", "চতুর্থ", "4", "four"],
    "৫ম": ["৫ম", "পঞ্চম", "5", "five"],
    "৬ষ্ঠ": ["৬ষ্ঠ", "৬ষ্ট", "ষষ্ঠ", "six", "6"],
    "৭ম": ["৭ম", "সপ্তম", "seven", "7"],
    "৮ম": ["৮ম", "অষ্টম", "eight", "8"],
    "৯ম": ["৯ম", "নবম", "nine", "9"],
    "১০ম": ["১০ম", "দশম", "ten", "10"]
  };

  for (const [className, aliases] of Object.entries(classes)) {
    if (aliases.includes(v)) return className;
  }

  return v;
}
  
async function searchStudentByRoll() {
  const selectedClass = classField.value;
  // শিক্ষক শুধু নিজের দায়িত্বপ্রাপ্ত শ্রেণিতে নম্বর দিতে পারবেন
if (profile?.role === "teacher") {
  const { data: assigned, error: assignedError } = await sb
    .from("teacher_classes")
    .select("class_name")
    .eq("profile_id", profile.id);

  if (assignedError) {
    alert("দায়িত্বপ্রাপ্ত শ্রেণি যাচাই করা যায়নি।");
    return;
  }

  const allowedClasses = (assigned || []).map(
    item => normalizeClass(item.class_name)
  );

  if (!allowedClasses.includes(normalizeClass(selectedClass))) {
    alert("এই শ্রেণিতে নম্বর দেওয়ার অনুমতি আপনার নেই।");
    return;
  }
}
  console.log("SELECTED CLASS:", selectedClass);
console.log("NORMALIZED CLASS:", normalizeClass(selectedClass));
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
    .select("name,roll,class_name")
    .eq("class_name", selectedClass)
.eq("roll", Number(roll))
.eq("is_active", true)
    .maybeSingle();

  if (error) {
    alert("তথ্য পাওয়া যায়নি: " + error.message);
    return;
  }

  if (!data) {
    alert("এই শ্রেণিতে এই রোলের শিক্ষার্থী পাওয়া যায়নি।");
    return;
  }

  nameField.value = data.name || "";
  rollValueField.value = data.roll;

  await checkDuplicateEntry();
}

searchButton.addEventListener("click", searchStudentByRoll);

rollSearch.addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    searchStudentByRoll();
  }
});
// শ্রেণি অনুযায়ী পরীক্ষার বিষয় তালিকা
const examSubjectsByClass = {
   "১ম": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আরবি ১ম পত্র",
    "আকাইদ ও ফিকহ",
    "বাংলা",
    "ইংরেজি",
    "গণিত"
  ],

  "২য়": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আরবি ১ম পত্র",
    "আকাইদ ও ফিকহ",
    "বাংলা",
    "ইংরেজি",
    "গণিত"
  ],

  "৩য়": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আরবি ১ম পত্র",
    "আকাইদ ও ফিকহ",
    "বাংলা",
    "ইংরেজি",
    "গণিত",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "বিজ্ঞান"
  ],

  "৪র্থ": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আরবি ১ম পত্র",
    "আকাইদ ও ফিকহ",
    "বাংলা",
    "ইংরেজি",
    "গণিত",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "বিজ্ঞান"
  ],

  "৫ম": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আরবি ১ম পত্র",
    "আরবি ২য় পত্র",
    "আকাইদ ও ফিকহ",
    "বাংলা",
    "ইংরেজি",
    "গণিত",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "বিজ্ঞান"
  ],
  "৬ষ্ঠ": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আকাইদ ও ফিকহ",
    "আরবি ১ম পত্র",
    "আরবি ২য় পত্র",
    "বাংলা ১ম পত্র",
    "বাংলা ২য় পত্র",
    "ইংরেজি ১ম পত্র",
    "ইংরেজি ২য় পত্র",
    "গণিত",
    "বিজ্ঞান",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "তথ্য ও যোগাযোগ প্রযুক্তি",
    "কৃষিশিক্ষা"
  ],
  "৭ম": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আকাইদ ও ফিকহ",
    "আরবি ১ম পত্র",
    "আরবি ২য় পত্র",
    "বাংলা ১ম পত্র",
    "বাংলা ২য় পত্র",
    "ইংরেজি ১ম পত্র",
    "ইংরেজি ২য় পত্র",
    "গণিত",
    "বিজ্ঞান",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "তথ্য ও যোগাযোগ প্রযুক্তি",
    "কৃষিশিক্ষা"
  ],
  "৮ম": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আকাইদ ও ফিকহ",
    "আরবি ১ম পত্র",
    "আরবি ২য় পত্র",
    "বাংলা ১ম পত্র",
    "বাংলা ২য় পত্র",
    "ইংরেজি ১ম পত্র",
    "ইংরেজি ২য় পত্র",
    "গণিত",
    "বিজ্ঞান",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "তথ্য ও যোগাযোগ প্রযুক্তি",
    "কৃষিশিক্ষা"
  ],
  "৯ম": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আকাইদ ও ফিকহ",
    "হাদিস শরিফ",
    "ইসলামের ইতিহাস",
    "আরবি ১ম পত্র",
    "আরবি ২য় পত্র",
    "বাংলা ১ম পত্র",
    "বাংলা ২য় পত্র",
    "ইংরেজি ১ম পত্র",
    "ইংরেজি ২য় পত্র",
    "গণিত",
    "তথ্য ও যোগাযোগ প্রযুক্তি",
    "কৃষিশিক্ষা"
  ],
  "১০ম": [
    "কুরআন মাজিদ ও তাজভিদ",
    "আকাইদ ও ফিকহ",
    "হাদিস শরিফ",
    "ইসলামের ইতিহাস",
    "আরবি ১ম পত্র",
    "আরবি ২য় পত্র",
    "বাংলা ১ম পত্র",
    "বাংলা ২য় পত্র",
    "ইংরেজি ১ম পত্র",
    "ইংরেজি ২য় পত্র",
    "গণিত",
    "তথ্য ও যোগাযোগ প্রযুক্তি",
    "কৃষিশিক্ষা"
  ]
};


function updateExamSubjects() {
  const selectedClass = normalizeClass(classField.value);

  if (!subjectField) return;

  const originalSubjects = examSubjectsByClass[selectedClass] || [];

  // একই বিষয় একাধিকবার থাকলে বাদ দেওয়া
  const subjects = [
    ...new Map(
      originalSubjects
        .filter(subject => subject)
        .map(subject => [
          String(subject).trim().replace(/\s+/g, ""),
          String(subject).trim()
        ])
    ).values()
  ];

  subjectField.innerHTML =
    '<option value="">বিষয় নির্বাচন করুন</option>' +
    subjects.map(subject =>
      `<option value="${subject}">${subject}</option>`
    ).join("");

  console.log("SELECTED CLASS:", selectedClass);
  console.log("UNIQUE SUBJECT LIST:", subjects);
  console.table(subjects);
  console.log(
  "DROPDOWN OPTION COUNT:",
  subjectField.options.length
);

console.log(
  "DROPDOWN OPTIONS:",
  Array.from(subjectField.options).map(option => option.text)
);
}

// বিষয় অনুযায়ী পূর্ণমান নির্ধারণ
function setSubjectTotal() {
  const subject = subjectField.value;
  const selectedClass = normalizeClass(classField.value);

  if (subject === "তথ্য ও যোগাযোগ প্রযুক্তি") {
    totalField.value = 50;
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

// শ্রেণি পরিবর্তন হলে বিষয় ও পূর্ণমান আপডেট
classField.addEventListener("change", () => {
  updateExamSubjects();

  rollSearch.value = "";
  nameField.value = "";
  rollValueField.value = "";

  writtenField.value = 0;
  mcqField.value = 0;
  practicalField.value = 0;

  setSubjectTotal();
});

// বিষয় পরিবর্তন হলে পূর্ণমান আপডেট
subjectField.addEventListener("change", setSubjectTotal);
// নম্বর গণনা
function calculateExamMarks() {
    writtenField.min = 0;
  mcqField.min = 0;
  practicalField.min = 0;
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
  $("examStudentSelect"),
  subjectField,
  examNameField,
  yearField
].forEach(field => {
  if (field) {
    field.addEventListener("change", checkDuplicateEntry);
  }
});

}
// তথ্য সংরক্ষণ
const entryForm = $("entry");

if (entryForm) {
entryForm.onsubmit = async e => {
  e.preventDefault();

  // পরীক্ষার নম্বর এন্ট্রির অনুমতি যাচাই
if (key === "exams") {
  const role = profile?.role;

  if (!["admin", "office", "teacher"].includes(role)) {
    alert("আপনার পরীক্ষার নম্বর এন্ট্রির অনুমতি নেই।");
    return;
  }

  
  if (role === "teacher") {
    const selectedClass = $("examClass")?.value;

    const { data: assignedClasses, error: classError } = await sb
      .from("teacher_classes")
      .select("class_name")
      .eq("profile_id", profile.id);

    if (classError) {
      alert("বরাদ্দকৃত শ্রেণি যাচাই করা যায়নি: " + classError.message);
      return;
    }

    const allowed = assignedClasses?.some(
      item => item.class_name === selectedClass
    );

    if (!allowed) {
      alert("আপনি শুধু নিজের বরাদ্দকৃত শ্রেণির নম্বর এন্ট্রি করতে পারবেন।");
      return;
    }
  }
}
// পরীক্ষার নম্বর এন্ট্রির অনুমতি যাচাই
if (key === "exams") {
  const role = profile?.role;

  if (!["admin", "office", "teacher"].includes(role)) {
    alert("আপনার পরীক্ষার নম্বর এন্ট্রির অনুমতি নেই।");
    return;
  }

  // শিক্ষক আগে সংরক্ষিত নম্বর পরিবর্তন করতে পারবেন না
  if (role === "teacher" && editingExamId !== null) {
    alert("শিক্ষক আগে সংরক্ষিত পরীক্ষার নম্বর পরিবর্তন করতে পারবেন না।");
    return;
  }

  // শিক্ষক শুধু বরাদ্দকৃত শ্রেণিতে নতুন নম্বর দিতে পারবেন
  if (role === "teacher") {
    const selectedClass = $("examClass")?.value;

    const { data: assignedClasses, error: classError } = await sb
      .from("teacher_classes")
      .select("class_name")
      .eq("profile_id", profile.id);

    if (classError) {
      alert("বরাদ্দকৃত শ্রেণি যাচাই করা যায়নি: " + classError.message);
      return;
    }

    const allowed = assignedClasses?.some(
      item => item.class_name === selectedClass
    );

    if (!allowed) {
      alert("আপনি শুধু নিজের বরাদ্দকৃত শ্রেণির নম্বর এন্ট্রি করতে পারবেন।");
      return;
    }
  }
}
  console.log("EXAM FORM SUBMIT STARTED:", key);
  let obj = Object.fromEntries(new FormData(e.target));
  // খালি জন্মতারিখকে null করা
if (obj.date_of_birth === "") {
  obj.date_of_birth = null;
}
// শিক্ষার্থীর ঐচ্ছিক খালি তথ্য
if (key === "students") {
  [
    "father_name",
    "mother_name",
    "phone",
    "guardian_phone",
    "address",
    "date_of_birth"
  ].forEach(field => {
    if (obj[field] === "") {
      obj[field] = null;
    }
  });
}
  // শিক্ষার্থীর ছবি আপলোড
  if (key === "students") {
    const photoFile = obj.student_photo;
    delete obj.student_photo;
// শিক্ষক শুধু বরাদ্দকৃত শ্রেণিতে নতুন নম্বর দিতে পারবেন
    if (photoFile && photoFile.size > 0) {
      try {
        obj.photo_path = await uploadStudentPhoto(photoFile);
      } catch (photoError) {
        alert("শিক্ষার্থীর ছবি আপলোড হয়নি: " + photoError.message);
        return;
      }
    }
  }
// কর্মচারীর শ্রেণি যাচাই
if (key === "staff") {
const allowedCategories = [
  "teacher",
  "fourth_class"
];

  if (!allowedCategories.includes(obj.employment_category)) {
    alert("কর্মচারীর শ্রেণি নির্বাচন করুন।");
    return;
  }

 // ৪র্থ শ্রেণীর কর্মচারীর শিক্ষক ইনডেক্স থাকবে না
if (obj.employment_category === "fourth_class") {
  obj.teacher_index = null;
}

  // শিক্ষক ছাড়া অন্যদের শিক্ষক অ্যাকাউন্ট তৈরি হবে না
}
  // শিক্ষক-কর্মচারীর ছবি আপলোড
  if (key === "staff") {
    const photoFile = obj.staff_photo;
    delete obj.staff_photo;

    if (photoFile && photoFile.size > 0) {
      try {
        obj.photo_url = await uploadStaffPhoto(photoFile);
      } catch (photoError) {
        alert("ছবি আপলোড হয়নি: " + photoError.message);
        return;
      }
    }
  }

  // অফিস সহকারীর শিক্ষার্থী তথ্য সম্পাদনার সীমা
  if (
    key === "students" &&
    editingId !== null &&
    profile?.role === "office"
  ) {
    const allowedFields = [
      "name",
      "father_name",
      "mother_name",
      "phone",
      "guardian_phone",
      "address",
      "date_of_birth",
      "photo_path"
    ];

    obj = Object.fromEntries(
      Object.entries(obj).filter(([field]) =>
        allowedFields.includes(field)
      )
    );
  }
// খালি জন্মতারিখকে null করা
if (obj.date_of_birth === "") {
  obj.date_of_birth = null;
}
  // সংখ্যার ঘরগুলো Number-এ রূপান্তর
  for (let k of [
    "amount", "marks", "total_marks",
    "written_marks", "mcq_marks",
    "practical_marks", "quantity", "roll"
  ]) {
    if (obj[k] !== undefined && obj[k] !== "") {
      obj[k] = Number(obj[k]);
    }
  }
// শুধু নতুন পরীক্ষার নম্বর এন্ট্রির সময় created_by যুক্ত করা
if (key === "exams" && editingExamId === null) {
  const {
    data: { user },
    error: authError
  } = await sb.auth.getUser();

  if (authError || !user) {
    alert("লগইন সেশন পাওয়া যায়নি। আবার লগইন করুন।");
    return;
  }

  obj.created_by = user.id;
  // নির্বাচিত শ্রেণি নিশ্চিত করা
if (profile?.role === "teacher") {
  obj.class_name = $("examClass")?.value || obj.class_name;

  console.log("TEACHER EXAM CLASS:", obj.class_name);
  console.log("TEACHER CREATED BY:", obj.created_by);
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
// শিক্ষকের শিক্ষার্থী তথ্য সম্পাদনা বন্ধ
if (
  key === "students" &&
  editingId !== null &&
  profile?.role === "teacher"
) {
  alert("শিক্ষক শিক্ষার্থীর তথ্য পরিবর্তন করতে পারবেন না।");
  return;
}
  // তথ্য সংরক্ষণ অথবা আপডেট
let error;

if (key === "students" && editingId !== null) {

  const result = await sb
    .from("students")
    .update(obj)
    .eq("id", editingId);

  error = result.error;

} else if (key === "textbooks" && editingTextbookId !== null) {

  const result = await sb
    .from("textbooks")
    .update(obj)
    .eq("id", editingTextbookId);

  error = result.error;

} else if (key === "exams" && editingExamId !== null) {

  const result = await sb
    .from("exams")
    .update(obj)
    .eq("id", editingExamId);

  error = result.error;

} else {

  console.log("EXAM INSERT DATA:", obj);
  console.log("LOGGED PROFILE:", profile);

  const { data: authData } = await sb.auth.getUser();
  console.log("AUTH USER:", authData?.user?.id);

  const result = await sb
    .from(key)
    .insert(obj);

  error = result.error;
  if (key === "exams" && result.error) {
  const { data: sessionData } = await sb.auth.getSession();

  alert(
    "পরীক্ষার নম্বর সংরক্ষণ ব্যর্থ\n" +
    "Role: " + profile?.role + "\n" +
    "Class: " + obj.class_name + "\n" +
    "Created By: " + obj.created_by + "\n" +
    "Auth User: " + sessionData?.session?.user?.id + "\n" +
    "Error: " + result.error.message
  );
}
}
  alert(
    error
      ? "সংরক্ষণ হয়নি: " + error.message
      : "তথ্য সংরক্ষণ হয়েছে"
  );

  if (!error) {

  // পরীক্ষার তথ্য সংরক্ষণ
  let savedExam = {};

  if (key === "exams") {
    savedExam = {
      examClass: $("examClass").value,
      examName: $("examName").value,
      examYear: $("examYear").value,
      subject: $("examSubject").value,
      totalMarks: $("examTotalMarks").value
    };
  }

  e.target.reset();

  if (key === "exams") {

    // আগের নির্বাচিত তথ্য ফিরিয়ে আনা
    $("examClass").value = savedExam.examClass;
    $("examName").value = savedExam.examName;
    $("examYear").value = savedExam.examYear;

    // শ্রেণির বিষয় তালিকা আপডেট
    updateExamSubjects();

    // বিষয় ও পূর্ণমান ফিরিয়ে আনা
    $("examSubject").value = savedExam.subject;
    $("examTotalMarks").value = savedExam.totalMarks;

    // নতুন শিক্ষার্থীর জন্য ঘর খালি
    $("examStudentName").value = "";
    $("examRollValue").value = "";
    $("examRollSearch").value = "";

    $("writtenMarks").value = 0;
    $("mcqMarks").value = 0;
    $("practicalMarks").value = 0;
    $("examMarks").value = 0;

    $("examDuplicateStatus").textContent = "";

    // নম্বরের ধরন অনুযায়ী ঘর আপডেট
    if (typeof updateExamMarksVisibility === "function") {
      updateExamMarksVisibility();
    }

    editingExamId = null;

    const button = $("entry").querySelector(
      'button:not([type="button"])'
    );

    if (button) {
      button.textContent = "নম্বর সংরক্ষণ করুন";
      button.disabled = true;
    }
  }

    if (key === "students" && editingId !== null) {
      editingId = null;

      const button = $("entry").querySelector(
        'button:not([type="button"])'
      );

      if (button) {
        button.textContent = "সংরক্ষণ করুন";
      }

      const classInput =
        $("entry").elements.namedItem("class_name");

      const rollInput =
        $("entry").elements.namedItem("roll");

      if (classInput) classInput.disabled = false;
      if (rollInput) rollInput.disabled = false;
    }
    if (key === "textbooks") {
      editingTextbookId = null;

      const button = $("entry").querySelector(
        'button:not([type="button"])'
      );

      if (button) {
        button.textContent = "বই সংরক্ষণ করুন";
      }
    }

if (key === "exams") {
  editingExamId = null;

  const button = $("entry").querySelector(
    'button:not([type="button"])'
  );

  if (button) {
    button.textContent = "নম্বর সংরক্ষণ করুন";
    button.disabled = true;
  }

  $("examDuplicateStatus").textContent = "";
}
console.log("ABOUT TO LOAD LIST:", key);
await list(key);
console.log("LIST LOADING FINISHED:", key);
  }
};
}
console.log("RENDER LIST SETUP:", key);
$("refresh").onclick = () => list(key);
console.log("EXAM CLASS FILTER CHECK:", {
  key: key,
  filterElement: $("examListClass"),
  filterValue: $("examListClass")?.value
});
// পরীক্ষার তালিকায় শ্রেণি পরিবর্তন হলে তালিকা আপডেট
const examListClass = $("examListClass");

if (key === "exams" && examListClass) {
  examListClass.addEventListener("change", () => {
  console.log("SELECTED EXAM LIST CLASS:", examListClass.value);
console.log("EXAM FILTER CHANGE VALUE:", examListClass.value);
  list(
    key,
    $("searchStudent").value,
    true,
    examListClass.value
  );
});
}
console.log("STAFF LIST INITIAL CALL:", key);
list(key);
  $("searchStudent").addEventListener("input", e => {
    list(key, e.target.value);
  }); 
}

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

  // আবেদনের তথ্য সংগ্রহ
  const { data: application, error: appError } = await sb
    .from("teacher_applications")
    .select("id, application_no, teacher_id, full_name, phone, email, designation, status")
    .eq("id", id)
    .single();

  if (appError || !application) {
    alert("আবেদনের তথ্য পাওয়া যায়নি: " + (appError?.message || ""));
    return;
  }

  if (application.status === "approved") {
    alert("এই আবেদন ইতিমধ্যে অনুমোদিত হয়েছে।");
    return;
  }

  // অনুমোদনের সময় স্থায়ী শিক্ষক আইডি তৈরি
  if (status === "approved") {

    // একই মোবাইল নম্বরের কর্মী আগে আছে কি না
    const { data: existingStaff, error: checkError } = await sb
      .from("staff")
      .select("id, teacher_index")
      .eq("phone", application.phone)
      .limit(1);

    if (checkError) {
      alert("শিক্ষক তালিকা পরীক্ষা করা যায়নি: " + checkError.message);
      return;
    }

    const staffMember = existingStaff?.[0] || null;

    // আগে ইনডেক্স থাকলে সেটি ব্যবহার, না থাকলে অ্যাডমিন দেবেন
    let teacherIndex = staffMember?.teacher_index || "";

    if (!teacherIndex) {
      teacherIndex = prompt(
        "শিক্ষকের সরকারি ইনডেক্স নম্বর দিন।\nউদাহরণ: M0039023"
      );

      if (!teacherIndex) return;
    }

    teacherIndex = teacherIndex.trim().toUpperCase();

    // ইনডেক্স যাচাই: M + ৭টি সংখ্যা
    if (!/^M\d{7}$/.test(teacherIndex)) {
      alert("ইনডেক্স নম্বর সঠিক নয়। M-এর পরে ৭টি সংখ্যা দিন।\nউদাহরণ: M0039023");
      return;
    }

    // M বাদ দিয়ে স্থায়ী শিক্ষক আইডি তৈরি
  const teacherId = "KM-131805-" + teacherIndex.substring(1);

    // একই ইনডেক্স অন্য কর্মীর আছে কি না
    const { data: duplicateIndex, error: indexError } = await sb
      .from("staff")
      .select("id")
      .eq("teacher_index", teacherIndex)
      .limit(1);

    if (indexError) {
      alert("ইনডেক্স যাচাই করা যায়নি: " + indexError.message);
      return;
    }

    if (
      duplicateIndex?.length &&
      (!staffMember || Number(duplicateIndex[0].id) !== Number(staffMember.id))
    ) {
      alert("এই সরকারি ইনডেক্স নম্বর অন্য একজনের নামে ব্যবহৃত হচ্ছে।");
      return;
    }

    // একই শিক্ষক আইডি আগে ব্যবহৃত হয়েছে কি না
    const { data: duplicateTeacher, error: teacherError } = await sb
      .from("teacher_applications")
      .select("id")
      .eq("teacher_id", teacherId)
      .neq("id", id)
      .limit(1);

    if (teacherError) {
      alert("শিক্ষক আইডি যাচাই করা যায়নি: " + teacherError.message);
      return;
    }

    if (duplicateTeacher?.length) {
      alert("এই শিক্ষক আইডি আগে থেকেই অন্য আবেদনে ব্যবহৃত হয়েছে।");
      return;
    }

    // প্রোফাইলে এই আইডি আগে আছে কি না
    const { data: existingProfile, error: profileError } = await sb
      .from("profiles")
      .select("id")
      .eq("teacher_id", teacherId)
      .limit(1);

    if (profileError) {
      alert("অ্যাকাউন্ট যাচাই করা যায়নি: " + profileError.message);
      return;
    }

    if (existingProfile?.length) {
      alert("এই শিক্ষক আইডি দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি হয়েছে।");
      return;
    }

    // আগে কর্মী থাকলে তার ইনডেক্স আপডেট
    if (staffMember) {

      const { error: staffUpdateError } = await sb
        .from("staff")
        .update({ teacher_index: teacherIndex })
        .eq("id", staffMember.id);

      if (staffUpdateError) {
        alert("কর্মীর ইনডেক্স সংরক্ষণ হয়নি: " + staffUpdateError.message);
        return;
      }

    } else {

      // নতুন শিক্ষক কর্মী তালিকায় যুক্ত
      const { error: staffInsertError } = await sb
        .from("staff")
        .insert({
  name: application.full_name,
  designation: application.designation,
  phone: application.phone,
  teacher_index: teacherIndex,
  employment_category: "teacher",
  is_active: true
});

      if (staffInsertError) {
        alert("শিক্ষক তালিকায় যুক্ত হয়নি: " + staffInsertError.message);
        return;
      }
    }

    // আবেদনে স্থায়ী শিক্ষক আইডি ও অনুমোদন সংরক্ষণ
    const { error: approveError } = await sb
      .from("teacher_applications")
      .update({
        teacher_id: teacherId,
        status: "approved"
      })
      .eq("id", id);

    if (approveError) {
      alert(
        "শিক্ষক তালিকায় তথ্য সংরক্ষিত হয়েছে, কিন্তু আবেদন অনুমোদন হয়নি: " +
        approveError.message
      );
      return;
    }

    alert(
      "শিক্ষকের আবেদন অনুমোদিত হয়েছে।\n" +
      "সরকারি ইনডেক্স: " + teacherIndex + "\n" +
      "স্থায়ী শিক্ষক আইডি: " + teacherId
    );

  } else {

    // আবেদন বাতিল
    const { error } = await sb
      .from("teacher_applications")
      .update({ status: status })
      .eq("id", id);

    if (error) {
      alert("আবেদনের অবস্থা পরিবর্তন হয়নি: " + error.message);
      return;
    }

    alert("শিক্ষকের আবেদন বাতিল করা হয়েছে।");
  }

  await render();
}

window.updateTeacherApplication = updateTeacherApplication;



// শিক্ষক-কর্মচারী তালিকা থেকে শিক্ষক অ্যাকাউন্ট তৈরি
async function createTeacherAccount(teacherId) {

  if (profile?.role !== "admin") {
    alert("শুধু অ্যাডমিন অ্যাকাউন্ট তৈরি করতে পারবেন।");
    return;
  }
const accountRole = prompt(
  "অ্যাকাউন্টের ধরন লিখুন:\nteacher = শিক্ষক\noffice = অফিস সহকারী",
  "teacher"
);

if (!["teacher", "office"].includes(accountRole)) {
  alert("সঠিক অ্যাকাউন্টের ধরন নির্বাচন করুন।");
  return;
}
  const emailInput = prompt("শিক্ষকের Gmail ঠিকানা লিখুন:");

  if (!emailInput) return;

  const email = emailInput.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    alert("সঠিক Gmail ঠিকানা লিখুন।");
    return;
  }

  const password = prompt(
    "শিক্ষকের প্রাথমিক পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর):"
  );

  if (!password) return;

  if (password.length < 8) {
    alert("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
    return;
  }

  const confirmPassword = prompt("পাসওয়ার্ড আবার লিখুন:");

  if (password !== confirmPassword) {
    alert("দুটি পাসওয়ার্ড মিলেনি।");
    return;
  }

 if (!confirm(
  (accountRole === "office"
    ? "অফিস সহকারী"
    : "শিক্ষক") +
  " আইডি: " + teacherId +
  "\nGmail: " + email +
  "\n\nএই তথ্য দিয়ে অ্যাকাউন্ট তৈরি করবেন?"
)) return;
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
  email: email,
  password: password,
  role: accountRole
})
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      alert(
        (result.error || "অ্যাকাউন্ট তৈরি হয়নি।") +
        "\nবিস্তারিত: " +
        (result.details || "বিস্তারিত পাওয়া যায়নি।")
      );
      return;
    }

    alert(
  (accountRole === "office"
    ? "অফিস সহকারীর অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।"
    : "শিক্ষক অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।") +
  "\nনাম: " + (result.name || "") +
  "\nশিক্ষক আইডি: " + result.teacher_id +
  "\nGmail: " + email
);

    await render();

  } catch (error) {
    alert("সংযোগ সমস্যা: " + error.message);
  }
}

window.createTeacherAccount = createTeacherAccount;

 // অ্যাডমিন কর্তৃক শিক্ষকের পাসওয়ার্ড পরিবর্তন
async function resetTeacherPassword(teacherId) {

  if (profile?.role !== "admin") {
    alert("শুধু অ্যাডমিন পাসওয়ার্ড পরিবর্তন করতে পারবেন।");
    return;
  }

  const password = prompt(
    "শিক্ষকের জন্য নতুন পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর):"
  );

  if (!password) return;

  if (password.length < 8) {
    alert("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
    return;
  }

  const confirmPassword = prompt("নতুন পাসওয়ার্ড আবার লিখুন:");

  if (password !== confirmPassword) {
    alert("দুটি পাসওয়ার্ড মিলেনি। আবার চেষ্টা করুন।");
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
          action: "reset_teacher_password",
          teacher_id: teacherId,
          new_password: password
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      alert(
        (result.error || "পাসওয়ার্ড পরিবর্তন হয়নি।") +
        "\nবিস্তারিত: " +
        (result.details || "বিস্তারিত পাওয়া যায়নি।")
      );
      return;
    }

    alert(
      "শিক্ষকের পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।\nশিক্ষক আইডি: " +
      result.teacher_id
    );

  } catch (error) {
    alert("সংযোগ সমস্যা: " + error.message);
  }
}

window.resetTeacherPassword = resetTeacherPassword;

// অ্যাডমিন কর্তৃক শিক্ষকের Gmail পরিবর্তন
async function updateTeacherEmail(teacherId) {

  if (profile?.role !== "admin") {
    alert("শুধু অ্যাডমিন Gmail পরিবর্তন করতে পারবেন।");
    return;
  }

  const newEmail = prompt(
    "নতুন Gmail ঠিকানা লিখুন:",
    "digitalmrktn8391@gmail.com"
  );

  if (!newEmail) return;

  const email = newEmail.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    alert("সঠিক Gmail ঠিকানা লিখুন।");
    return;
  }

  if (!confirm(
    "শিক্ষক আইডি " + teacherId +
    "-এর Gmail কি " + email + " করতে চান?"
  )) return;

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
          action: "update_teacher_email",
          teacher_id: teacherId,
          new_email: email
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      alert(result.error || "Gmail পরিবর্তন করা যায়নি।");
      return;
    }

    alert("Gmail সফলভাবে পরিবর্তন হয়েছে।");

  } catch (error) {
    alert("সংযোগ সমস্যা: " + error.message);
  }
}

window.updateTeacherEmail = updateTeacherEmail;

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

  const subjects = [
    "কুরআন মাজিদ ও তাজভিদ",
    "আকাইদ ও ফিকহ",
    "আরবি ১ম পত্র",
    "আরবি ২য় পত্র",
    "বাংলা ১ম পত্র",
    "বাংলা ২য় পত্র",
    "ইংরেজি ১ম পত্র",
    "ইংরেজি ২য় পত্র",
    "গণিত",
    "বিজ্ঞান",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "তথ্য ও যোগাযোগ প্রযুক্তি"
  ];

  if (["৯ম", "১০ম"].includes(className)) {
    subjects.push("হাদিস শরিফ", "ইসলামের ইতিহাস");
  }

  const optionalSubject = "কৃষিশিক্ষা";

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
    resultTable.innerHTML = "<p>কোনো নম্বর পাওয়া যায়নি।</p>";
    return;
  }

  function getGrade(percent) {
    if (percent >= 80) return { grade: "A+", point: 5 };
    if (percent >= 70) return { grade: "A", point: 4 };
    if (percent >= 60) return { grade: "A-", point: 3.5 };
    if (percent >= 50) return { grade: "B", point: 3 };
    if (percent >= 40) return { grade: "C", point: 2 };
    if (percent >= 33) return { grade: "D", point: 1 };
    return { grade: "F", point: 0 };
  }

  const students = {};

  data.forEach(row => {
    const key = String(row.roll);

    if (!students[key]) {
      students[key] = {
        name: row.student_name,
        roll: row.roll,
        subjects: {}
      };
    }

    students[key].subjects[row.subject] = {
      marks: Number(row.marks),
      full: Number(row.total_marks)
    };
  });

  const incomplete = [];
  const result = [];

  Object.values(students).forEach(student => {
    const missing = subjects.filter(
      subject => !student.subjects[subject]
    );

    if (missing.length) {
      incomplete.push({
        name: student.name,
        roll: student.roll,
        missing
      });
      return;
    }

    const compulsoryGrades = subjects.map(subject => {
      const item = student.subjects[subject];
      const percent = item.full
        ? item.marks / item.full * 100
        : 0;

      return {
        name: subject,
        ...getGrade(percent)
      };
    });

    const failedSubjects = compulsoryGrades
      .filter(item => item.point === 0)
      .map(item => item.name);

    const optional = student.subjects[optionalSubject];

    if (!optional) {
      incomplete.push({
        name: student.name,
        roll: student.roll,
        missing: [optionalSubject]
      });
      return;
    }

    const optionalPercent = optional.full
      ? optional.marks / optional.full * 100
      : 0;

    const optionalGrade = getGrade(optionalPercent);

    const bonus = Math.max(0, optionalGrade.point - 2);

    const totalMarks = Object.values(student.subjects)
      .reduce((sum, item) => sum + item.marks, 0);

    const fullMarks = Object.values(student.subjects)
      .reduce((sum, item) => sum + item.full, 0);

    const passed = failedSubjects.length === 0;

    const averagePoint = compulsoryGrades.reduce(
      (sum, item) => sum + item.point, 0
    ) / compulsoryGrades.length;

    const gpa = passed
      ? Math.min(5, averagePoint + bonus / compulsoryGrades.length)
      : 0;

    result.push({
      ...student,
      totalMarks,
      fullMarks,
      percent: fullMarks ? totalMarks / fullMarks * 100 : 0,
      failedSubjects,
      status: passed ? "উত্তীর্ণ" : "অকৃতকার্য",
      gpa: gpa.toFixed(2),
      grade: passed ? getGrade(gpa * 20).grade : "F"
    });
  });

  if (incomplete.length) {
    resultTable.innerHTML = `
      <h3>অসম্পূর্ণ নম্বর</h3>
      <p>সব বিষয়ের নম্বর এন্ট্রি না হওয়া পর্যন্ত চূড়ান্ত ফলাফল প্রকাশ করা যাবে না।</p>
      <table>
        <thead>
          <tr>
            <th>রোল</th>
            <th>নাম</th>
            <th>যেসব বিষয়ের নম্বর বাকি</th>
          </tr>
        </thead>
        <tbody>
          ${incomplete.map(s => `
            <tr>
              <td>${esc(s.roll)}</td>
              <td>${esc(s.name)}</td>
              <td>${s.missing.map(esc).join(", ")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
    return;
  }

  const passed = result
    .filter(s => s.status === "উত্তীর্ণ")
    .sort((a, b) => b.totalMarks - a.totalMarks);

  const failed = result
    .filter(s => s.status === "অকৃতকার্য")
    .sort((a, b) => b.totalMarks - a.totalMarks);

  function makeRows(items) {
    return items.map((s, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${esc(s.name)}</td>
        <td>${esc(s.roll)}</td>
        <td>
          ${Object.entries(s.subjects).map(([name, item]) =>
            `${esc(name)}: ${item.marks}/${item.full}`
          ).join("<br>")}
        </td>
        <td>${s.totalMarks}</td>
        <td>${s.fullMarks}</td>
        <td>${s.percent.toFixed(2)}%</td>
        <td>${s.grade}</td>
        <td>${s.gpa}</td>
        <td>${s.failedSubjects.length
          ? s.failedSubjects.map(esc).join(", ")
          : "নেই"}</td>
        <td>${s.status}</td>
      </tr>
    `).join("");
  }

  const tableHead = `
    <tr>
      <th>মেধাক্রম</th>
      <th>নাম</th>
      <th>রোল</th>
      <th>বিষয়ভিত্তিক নম্বর</th>
      <th>মোট প্রাপ্ত</th>
      <th>পূর্ণমান</th>
      <th>শতকরা</th>
      <th>গ্রেড</th>
      <th>GPA</th>
      <th>ফেল করা বিষয়</th>
      <th>ফলাফল</th>
    </tr>
  `;

  resultTable.innerHTML = `
    <h3>${esc(className)} শ্রেণি — ${esc(examName)} — ${esc(examYear)}</h3>

    <h3>উত্তীর্ণ শিক্ষার্থী (${passed.length} জন)</h3>
    <div class="tablewrap">
      <table>
        <thead>${tableHead}</thead>
        <tbody>${makeRows(passed)}</tbody>
      </table>
    </div>

    <h3>অকৃতকার্য শিক্ষার্থী (${failed.length} জন)</h3>
    <div class="tablewrap">
      <table>
        <thead>${tableHead}</thead>
        <tbody>${makeRows(failed)}</tbody>
      </table>
    </div>
  `;
}
 // অ্যাডমিনের পরীক্ষার নম্বর সংশোধন
async function editExam(id) {
  if (!["admin", "office"].includes(profile?.role)) {
  alert("শুধু অ্যাডমিন ও অফিস সহকারী নম্বর সংশোধন করতে পারবেন।");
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
// সংশোধনের সময় শ্রেণি অনুযায়ী বিষয় লোড
const classField = $("examClass");

classField.value = data.class_name;

classField.dispatchEvent(
  new Event("change", { bubbles: true })
);
  for (const [column, elementId] of Object.entries(fields)) {
    const field = $(elementId);
    if (field && data[column] !== null && data[column] !== undefined) {
      field.value = data[column];
    }
  }

  $("examRollSearch").value = data.roll;
  $("examStudentName").value = data.student_name;
  // আগের বিষয়টি পুনরায় নির্বাচন
const subjectField = $("examSubject");

subjectField.value = data.subject;

subjectField.dispatchEvent(
  new Event("change", { bubbles: true })
);

  alert("পুরোনো নম্বর ফর্মে আনা হয়েছে। সংশোধন করে সংরক্ষণ করুন।");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// তালিকা দেখানো
async function list(key, searchText = "", activeStatus = true, selectedExamClass = $("examListClass")?.value || "") {
  console.log("LIST RECEIVED CLASS:", selectedExamClass);

  let query = sb
    .from(key)
    .select("*")
    .order("created_at", { ascending: false });

  const rows = $("rows");
  console.log("LIST FUNCTION CALLED:", key);

  // সক্রিয় ও নিষ্ক্রিয় শিক্ষক এবং শিক্ষার্থী আলাদা করে দেখানো

if (key === "students" || key === "staff") {
  query = query.eq("is_active", activeStatus);
}

console.log("ACTIVE STATUS FILTER:", key, activeStatus);
// শিক্ষক শুধু নিজের বরাদ্দকৃত শ্রেণির শিক্ষার্থী দেখবেন
if (key === "students" && profile?.role === "teacher") {

  const { data: assignedClasses, error: classError } = await sb
    .from("teacher_classes")
    .select("class_name")
    .eq("profile_id", profile.id);

  if (classError) {
    rows.innerHTML = `<p>শ্রেণির তথ্য পাওয়া যায়নি: ${esc(classError.message)}</p>`;
    return;
  }

  const classNames = (assignedClasses || []).map(
    item => item.class_name
  );

  if (!classNames.length) {
    rows.innerHTML = "<p>আপনার কোনো শ্রেণি বরাদ্দ করা হয়নি।</p>";
    return;
  }

  query = query.in("class_name", classNames);
}
// পরীক্ষার তালিকায় নির্বাচিত শ্রেণি অনুযায়ী ফিল্টার
if (key === "exams" && selectedExamClass) {
  query = query.eq("class_name", selectedExamClass);
}

const { data, error } = await query.limit(100);
  console.log("মোট পাওয়া রেকর্ড:", data?.length);
console.log("ডাটাবেজের ত্রুটি:", error);
console.log("প্রথম রেকর্ড:", data?.[0]);
  console.log("LIST QUERY RESULT:", key, { data, error });
  if (key === "staff") {
  console.log("STAFF DATA:", data);
  console.log("STAFF ERROR:", error);
  console.log("STAFF COUNT:", data?.length);
}
  
  if (key === "staff") {
  console.log("STAFF NAME DATA:", JSON.stringify(data, null, 2));
}
  console.log("STUDENT PHOTO DATA:", data?.[0]?.photo_path);
  // Private Bucket থেকে শিক্ষার্থীদের ছবির Signed URL তৈরি
if (key === "students") {
  for (const student of data || []) {
    if (student.photo_path) {
      const { data: signedData, error: signedError } =
        await sb.storage
          .from("student-photos")
          .createSignedUrl(student.photo_path, 3600);

      if (signedError) {
        console.error("ছবির URL তৈরি হয়নি:", signedError.message);
        student.photo_signed_url = null;
      } else {
        student.photo_signed_url = signedData.signedUrl;
      }
    }
  }
}
  console.log("ALL STUDENT PHOTO PATHS:", (data || []).map(r => r.photo_path));

  if (error) {
    rows.innerHTML = `<p>${esc(error.message)}</p>`;
    return;
  }
  // সার্চ অনুযায়ী তালিকা তৈরি
let filtered = (data || []).filter(r =>
  Object.values(r).some(v =>
    String(v ?? "").toLowerCase()
      .includes(searchText.toLowerCase())
  )
);

  // পরীক্ষার তালিকা নির্বাচিত শ্রেণি অনুযায়ী ফিল্টার
if (key === "exams" && selectedExamClass) {
  filtered = filtered.filter(r =>
    String(r.class_name || "").trim() === selectedExamClass
  );
}

  if (!filtered.length) {
    rows.innerHTML = "<p>কোনো তথ্য পাওয়া যায়নি।</p>";
    return;
  }

  const isAdmin = profile?.role === "admin";
  // পাঠ্যবইয়ের তালিকা
if (key === "textbooks") {
  rows.innerHTML = `
    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            <th>শ্রেণি</th>
            <th>বিষয়</th>
            <th>বইয়ের নাম</th>
            <th>লেখক</th>
            <th>শিক্ষাবর্ষ</th>
            ${isAdmin ? "<th>কাজ</th>" : ""}
          </tr>
        </thead>
        <tbody>
          ${filtered.map(r => `
            <tr>
              <td>${esc(r.class_name)}</td>
              <td>${esc(r.subject)}</td>
              <td>${esc(r.title)}</td>
              <td>${esc(r.author || "")}</td>
              <td>${esc(r.academic_year)}</td>
         ${["admin", "office"].includes(profile?.role) ? `
                <td>
                  <button type="button"
                    onclick="editTextbook(${Number(r.id)})">
                    সংশোধন
                  </button>
                  <button type="button"
                    onclick="deleteTextbook(${Number(r.id)})">
                    মুছুন
                  </button>
                </td>
              ` : ""}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
  return;
}

// পরীক্ষার নম্বর Excel-এর মতো বিষয়ভিত্তিক কলামে দেখানো
if (key === "exams") {

  // সার্চে পাওয়া শিক্ষার্থীদের শনাক্ত করা
  const getStudentKey = r => JSON.stringify([
    r.class_name,
    r.roll,
    r.exam_name,
    r.exam_year,
    r.student_name
  ]);

  const visibleKeys = new Set(filtered.map(getStudentKey));

  // একই শিক্ষার্থীর সব বিষয়ের নম্বর একত্র করা
  const examRows = (data || []).filter(r =>
  visibleKeys.has(getStudentKey(r))
);
    // পরীক্ষার বিষয়গুলোর নাম একীভূত করা
const normalizeExamSubject = subject => {
  let name = String(subject || "")
    .normalize("NFC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .trim()
    .replace(/\s+/g, " ");

   const subjectAliases = {
      "ইংরেজী": "ইংরেজি ১ম পত্র",
  "কৃষি শিক্ষা": "কৃষিশিক্ষা"

  };

  // শুধু বাংলা নামে থাকা পুরোনো বিষয়টি তালিকা থেকে বাদ
  if (name === "বাংলা") return "";

  return subjectAliases[name] || name;
};
// ডেটাবেজে থাকা বিষয়গুলোর প্রকৃত নাম পরীক্ষা
console.log(
  "EXAM SUBJECT RAW NAMES:",
  [...new Set((data || []).map(r => r.subject))]
);

const debugSubjects = [
  ...new Set(
    (data || []).map(r => normalizeExamSubject(r.subject))
  )
];

console.log("EXAM SUBJECT NORMALIZED:", debugSubjects);

console.table(
  debugSubjects.map((subject, index) => ({
    serial: index + 1,
    subject: subject,
    length: subject.length
  }))
);

// একই শিক্ষার্থীর একই বিষয়ে একাধিক রেকর্ড আছে কি না
const duplicateCheck = {};

examRows.forEach(r => {
  const key = JSON.stringify([
    r.class_name,
    r.roll,
    r.exam_name,
    r.exam_year,
    normalizeExamSubject(r.subject)
  ]);

  duplicateCheck[key] = (duplicateCheck[key] || 0) + 1;
});

console.log(
  "DUPLICATE EXAM RECORDS:",
  Object.entries(duplicateCheck).filter(([key, count]) => count > 1)
);
// ডেটা পরীক্ষা
console.log("FILTERED DATA:", filtered);
console.log("ALL EXAM DATA:", data);
console.log("VISIBLE KEYS:", [...visibleKeys]);
console.log("MATCHED EXAM ROWS:", examRows);
// বিষয় নাম স্বাভাবিক করার ফাংশন
// পরীক্ষার তালিকায় নির্বাচিত শ্রেণি অনুযায়ী বিষয় নির্ধারণ
console.log(
  "SELECTED CLASS:",
  selectedExamClass
);

console.log(
  "DATABASE CLASS NAMES:",
  [...new Set((data || []).map(r => r.class_name))]
);
const subjectSourceRows = selectedExamClass
  ? examRows.filter(r =>
      String(r.class_name || "").trim() === selectedExamClass
    )
  : examRows;

const subjectNames = [
  ...new Set(
    subjectSourceRows
      .map(r => normalizeExamSubject(r.subject))
      .filter(Boolean)
  )
].sort((a, b) => a.localeCompare(b, "bn"));
console.log("SELECTED EXAM CLASS:", JSON.stringify(selectedExamClass));

console.log(
  "EXAM ROW CLASSES:",
  [...new Set(examRows.map(r => JSON.stringify(r.class_name)))]
);

console.log(
  "SUBJECT SOURCE CLASSES:",
  [...new Set(subjectSourceRows.map(r => r.class_name))]
);
console.log("FINAL SUBJECT NAMES:", subjectNames);
  const studentGroups = new Map();

// নির্বাচিত শ্রেণির রেকর্ড দিয়েই শিক্ষার্থী গ্রুপ তৈরি
subjectSourceRows.forEach(r => {
    const groupKey = getStudentKey(r);

    if (!studentGroups.has(groupKey)) {
      studentGroups.set(groupKey, {
        class_name: r.class_name,
        roll: r.roll,
        student_name: r.student_name,
        exam_name: r.exam_name,
        exam_year: r.exam_year,
        subjects: {}
      });
    }

    const normalizedSubject = normalizeExamSubject(r.subject);

if (normalizedSubject) {
  studentGroups.get(groupKey).subjects[normalizedSubject] = r;
}
  });

  const groupedStudents = [...studentGroups.values()];
  console.log(
  "SELECTED CLASS FOR STUDENTS:",
  selectedExamClass
);

console.log(
  "GROUPED STUDENT CLASSES:",
  [...new Set(groupedStudents.map(s => s.class_name))]
);

console.log(
  "GROUPED STUDENT COUNT:",
  groupedStudents.length
);

  rows.innerHTML = `
    <div class="tablewrap">
      <table class="exam-table">
        <thead>
          <tr>
            <th style="border:1px solid #999;">শ্রেণি</th>
            <th style="border:1px solid #999;">পরীক্ষা</th>
            <th style="border:1px solid #999;">বছর</th>
            <th style="border:1px solid #999;">রোল</th>
            <th style="border:1px solid #999;">শিক্ষার্থীর নাম</th>

            ${subjectNames.map(subject => `
              <th style="border:1px solid #999;">
                ${esc(subject)}
              </th>
            `).join("")}
            ${isAdmin ? `
  <th style="border:1px solid #999;">কাজ</th>
` : ""}

          </tr>
        </thead>

        <tbody>
          ${groupedStudents.map(student => `
            <tr>
              <td style="border:1px solid #999;">
                ${esc(student.class_name)}
              </td>

              <td style="border:1px solid #999;">
                ${esc(student.exam_name)}
              </td>

              <td style="border:1px solid #999;">
                ${esc(student.exam_year)}
              </td>

              <td style="border:1px solid #999;">
                ${esc(student.roll)}
              </td>

              <td style="border:1px solid #999;">
                ${esc(student.student_name)}
              </td>

              ${subjectNames.map(subject => {
                const exam = student.subjects[subject];

                if (!exam) {
                  return `
                    <td style="border:1px solid #999;text-align:center;">
                      —
                    </td>
                  `;
                }

                return `
  <td style="border:1px solid #999;text-align:center;">
    <strong>
      ${esc(exam.marks)}/${esc(exam.total_marks)}
    </strong>
  </td>
`;
                         }).join("")}

    ${["admin", "office"].includes(profile?.role) ? `
  <td class="exam-actions-cell">
    <details class="exam-actions">
      <summary>
        সংশোধন (${Object.values(student.subjects).length})
      </summary>

      <div class="exam-actions-list">
        ${Object.values(student.subjects).map(exam => `
          <button type="button"
            onclick="editExam(${Number(exam.id)})">
            ${esc(exam.subject)} সংশোধন
          </button>
        `).join("")}
      </div>
    </details>
  </td>
` : ""}

            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  return;
}


  let columns = Object.keys(filtered[0])
  .filter(k =>
    !["id", "created_at"].includes(k) &&
    (key === "staff" || k !== "photo_url")
  );


if (key === "students") {
  const firstColumns = [
    "__serial",
    "class_name",
    "roll",
    "name",
    "father_name",
    "mother_name",
    "date_of_birth",
    "student_id",
    "photo_signed_url"
  ];

  columns = firstColumns.filter(k =>
    k === "__serial" ||
    k === "photo_signed_url" ||
    Object.prototype.hasOwnProperty.call(filtered[0], k)
  );

  columns = columns.concat(
    Object.keys(filtered[0]).filter(k =>
      !firstColumns.includes(k) &&
      ![
        "id",
        "created_at",
        "student_name",
        "photo_url",
        "photo_path"
      ].includes(k)
    )
  );
}


if (key === "students") {
  const firstColumns = [
    "__serial",
    "class_name",
    "roll",
    "name",
    "father_name",
    "mother_name",
    "date_of_birth",
    "student_id",
    "photo_signed_url"
  ];

  columns = firstColumns.filter(k =>
    k === "__serial" ||
    k === "photo_signed_url" ||
    Object.prototype.hasOwnProperty.call(filtered[0], k)
  );

  columns = columns.concat(
    Object.keys(filtered[0]).filter(k =>
      !firstColumns.includes(k) &&
      ![
        "id",
        "created_at",
        "student_name",
        "photo_url",
        "photo_path"
      ].includes(k)
    )
  );
}

if (key === "staff") {
  columns = ["photo_url", "name"].concat(
    columns.filter(k => k !== "photo_url" && k !== "name")
  );
}

console.log("STUDENT TABLE COLUMNS:", columns);
  rows.innerHTML = `
    <table>
      <thead>
        <tr>
          ${columns
            .map(k => `<th>${labels[k] || esc(k)}</th>`)
            .join("")}
         ${(
(key === "exams" && ["admin", "office"].includes(profile?.role)) ||
(key === "staff" && isAdmin)
) || (
  key === "students" &&
  (isAdmin || profile?.role === "office")
)
  ? "<th>কাজ</th>"
  : ""}
        </tr>
      </thead>

      <tbody>
        ${filtered.map((r, index) => `
          <tr>
            ${columns
.map(k => {
  if (k === "__serial") {
  return `<td>${index + 1}</td>`;
}
  let value = r[k];

  if (k === "employment_type") {
    value = value === "mpo"
      ? "এমপিওভুক্ত"
      : value === "non_mpo"
        ? "নন-এমপিও"
        : "নির্ধারণ হয়নি";
  }
 // শিক্ষকের নাম
if (key === "staff" && k === "name") {
  return `<td>${esc(value)}</td>`;
}
// শিক্ষকের ছবি
if (key === "staff" && k === "photo_url") {
  let photoHtml = "ছবি নেই";

  if (value) {
    const { data: photoData } = sb.storage
      .from("staff-photos")
      .getPublicUrl(value);

    console.log("STAFF PHOTO PATH:", value);
    console.log("STAFF PHOTO URL:", photoData?.publicUrl);

    photoHtml = `<img src="${esc(photoData.publicUrl)}"
      onerror="console.error('শিক্ষকের ছবি লোড হয়নি:', this.src);"
      style="width:50px;height:60px;object-fit:cover;border-radius:5px;">`;
  }

  return `<td>${photoHtml}</td>`;
}
// শিক্ষার্থীর ছবি
if (key === "students" && k === "photo_signed_url") {
  let photoHtml = "ছবি নেই";

  if (value) {
    photoHtml = `<img src="${esc(value)}"
      alt="শিক্ষার্থীর ছবি"
      onerror="this.outerHTML='ছবি লোড হয়নি';"
      style="width:50px;height:60px;object-fit:cover;border-radius:5px;">`;
  }

 return `<td style="text-align:center; vertical-align:middle;">${photoHtml}</td>`;
}
return `<td>${esc(value)}</td>`;
})
.join("")}

       ${key === "exams" && ["admin", "office"].includes(profile?.role)
  ? `<td>
      <button type="button"
        onclick="editExam(${Number(r.id)})">
        সংশোধন
      </button>
    </td>`
  
: key === "staff" && isAdmin
  ? `<td>
      <button type="button"
        onclick="uploadStaffPhotoForExisting(${Number(r.id)})">
        ছবি আপলোড
      </button>
          ${r.employment_category === "teacher" &&
  r.teacher_index && r.is_active
  ? `<button type="button"
      onclick="createTeacherAccount('KM-131805-${String(r.teacher_index).replace(/^M/, "")}')">
      শিক্ষক অ্যাকাউন্ট তৈরি
    </button>`
  : ""}

    ${r.name === "মাজহারুল ইসলাম"
  ? `<button type="button"
      onclick="updateTeacherEmail('${esc(r.teacher_id)}')">
      Gmail পরিবর্তন
    </button>`
  : ""}
  ${r.name === "মাজহারুল ইসলাম" && r.teacher_id
  ? `<button type="button"
      onclick="resetTeacherPassword('${esc(r.teacher_id)}')">
      পাসওয়ার্ড পরিবর্তন
    </button>`
  : ""}

     ${r.employment_category === "fourth_class"
  ? "৪র্থ শ্রেণীর কর্মচারী"
  : r.employment_category === "teacher"
    ? !r.teacher_index
      ? `<button type="button"
          onclick="assignTeacherIndex(${Number(r.id)})">
          ইনডেক্স দিন
        </button>`
      : "ইনডেক্স দেওয়া হয়েছে"
    : ""}

      <button type="button"
        onclick="toggleStaffStatus(${Number(r.id)}, ${r.is_active ? "false" : "true"})">
        ${r.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}
      </button>
    </td>`

  : key === "students" && (isAdmin || profile?.role === "office")
  ? `<td>
      <button type="button"
        onclick="editStudent(${Number(r.id)})">
        তথ্য সম্পাদনা
      </button>

      ${isAdmin
        ? `<button type="button"
            onclick="toggleStudentStatus(${Number(r.id)}, ${r.is_active ? "false" : "true"})">
            ${r.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}
          </button>`
        : ""}
    </td>`
  : ""}
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}
// আগে থেকে থাকা শিক্ষকের ছবি আপলোড

// শিক্ষক-কর্মচারীর ছবি Supabase Storage-এ আপলোড
async function uploadStaffPhoto(file) {
  if (!file) {
    throw new Error("কোনো ছবি নির্বাচন করা হয়নি।");
  }

  if (!file.type.startsWith("image/")) {
    throw new Error("শুধু ছবি আপলোড করা যাবে।");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("ছবির সাইজ ৫ MB-এর কম হতে হবে।");
  }

  const extension = file.name.split(".").pop().toLowerCase();
  const safeExtension = ["jpg", "jpeg", "png", "webp"].includes(extension)
    ? extension
    : "jpg";

  const filePath =
    `staff/${Date.now()}_${crypto.randomUUID()}.${safeExtension}`;

  const { data, error } = await sb.storage
    .from("staff-photos")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (error) {
    console.error("STAFF PHOTO UPLOAD ERROR:", error);
    throw error;
  }

  console.log("STAFF PHOTO UPLOADED:", data.path);

  return data.path;
}

async function uploadStaffPhotoForExisting(id) {
  if (!["admin", "office"].includes(profile?.role)) {
  alert("শুধু অ্যাডমিন ও অফিস সহকারী নম্বর সংশোধন করতে পারবেন।");
  return;
}

  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";

  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;

    try {
      const path = await uploadStaffPhoto(file);

      const { error } = await sb
        .from("staff")
        .update({ photo_url: path })
        .eq("id", id);

      if (error) throw error;

      alert("শিক্ষকের ছবি সফলভাবে সংরক্ষণ হয়েছে।");
      await list("staff");
    } catch (error) {
      alert("ছবি সংরক্ষণ হয়নি: " + error.message);
    }
  };

  input.click();
}

window.uploadStaffPhotoForExisting = uploadStaffPhotoForExisting;
// পাঠ্যবই সম্পাদনা
async function editTextbook(id) {
  if (profile?.role !== "admin") {
    alert("শুধু অ্যাডমিন পাঠ্যবই সম্পাদনা করতে পারবেন।");
    return;
  }

  const { data, error } = await sb
    .from("textbooks")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    alert("পাঠ্যবইয়ের তথ্য পাওয়া যায়নি।");
    return;
  }

  const form = $("entry");

  if (!form) return;

  ["class_name", "subject", "title", "author", "academic_year"]
    .forEach(field => {
      const input = form.elements.namedItem(field);
      if (input) input.value = data[field] || "";
    });

  editingTextbookId = id;

  const button = form.querySelector("button");
  if (button) button.textContent = "পাঠ্যবই আপডেট করুন";

  form.scrollIntoView({ behavior: "smooth" });
}

window.editTextbook = editTextbook;


// পাঠ্যবই মুছে ফেলা
async function deleteTextbook(id) {
  if (profile?.role !== "admin") {
    alert("শুধু অ্যাডমিন পাঠ্যবই মুছতে পারবেন।");
    return;
  }

  if (!confirm("এই পাঠ্যবইয়ের তথ্য মুছে ফেলতে চান?")) return;

  const { error } = await sb
    .from("textbooks")
    .delete()
    .eq("id", id);

  if (error) {
    alert("মুছে ফেলা যায়নি: " + error.message);
    return;
  }

  alert("পাঠ্যবইয়ের তথ্য মুছে ফেলা হয়েছে।");
  await list("textbooks");
}

window.deleteTextbook = deleteTextbook;
// শিক্ষক সক্রিয় বা নিষ্ক্রিয় করা
async function toggleStaffStatus(id, newStatus) {
  if (profile?.role !== "admin") {
    alert("শুধুমাত্র অ্যাডমিন এই কাজ করতে পারবেন।");
    return;
  }

  const message = newStatus
    ? "এই শিক্ষককে আবার সক্রিয় করতে চান?"
    : "এই শিক্ষককে নিষ্ক্রিয় করতে চান?";

  if (!confirm(message)) return;

  const { error } = await sb
    .from("staff")
    .update({ is_active: newStatus })
    .eq("id", id);

  if (error) {
    alert("অবস্থা পরিবর্তন করা যায়নি: " + error.message);
    return;
  }

  alert(newStatus
    ? "শিক্ষককে সক্রিয় করা হয়েছে।"
    : "শিক্ষককে নিষ্ক্রিয় করা হয়েছে।");

  await list("staff", "", !newStatus);
}
// শিক্ষককে স্থায়ী ইনডেক্স নম্বর বরাদ্দ
async function assignTeacherIndex(id) {
  if (profile?.role !== "admin") {
    alert("শুধুমাত্র অ্যাডমিন ইনডেক্স দিতে পারবেন।");
    return;
  }

  const teacherIndex = prompt("শিক্ষকের সরকারি ইনডেক্স নম্বর লিখুন:");

  if (teacherIndex === null) return;

  const indexValue = teacherIndex.trim();

  if (!indexValue) {
    alert("ইনডেক্স নম্বর খালি রাখা যাবে না।");
    return;
  }

  const { error } = await sb
    .from("staff")
    .update({ teacher_index: indexValue })
    .eq("id", id)
    .is("teacher_index", null);

  if (error) {
    alert("ইনডেক্স দেওয়া যায়নি: " + error.message);
    return;
  }

  alert("শিক্ষকের ইনডেক্স নম্বর সফলভাবে সংরক্ষণ হয়েছে।");

  await list("staff");
}
async function editStudent(id) {
  if (!["admin", "office"].includes(profile?.role)) {
    alert("আপনার এই কাজের অনুমতি নেই।");
    return;
  }

  const { data: student, error } = await sb
    .from("students")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !student) {
    alert("শিক্ষার্থীর তথ্য পাওয়া যায়নি।");
    console.error(error);
    return;
  }

  editingId = id;

  const form = $("entry");

  if (!form) {
    alert("সম্পাদনা ফর্ম পাওয়া যায়নি।");
    return;
  }

  [
    "name",
    "father_name",
    "mother_name",
    "class_name",
    "roll",
    "phone",
    "address",
    "date_of_birth",
    "guardian_phone"
  ].forEach(field => {
    const input = form.elements.namedItem(field);

    if (input) {
      input.value = student[field] ?? "";
    }
  });

  const button = form.querySelector("button");
  if (button) {
    button.textContent = "তথ্য আপডেট করুন";
  }

  form.scrollIntoView({ behavior: "smooth" });
}

window.editStudent = editStudent;
// শিক্ষার্থী সক্রিয় বা নিষ্ক্রিয় করা
async function toggleStudentStatus(id, newStatus) {
  if (profile?.role !== "admin") {
    alert("শুধুমাত্র অ্যাডমিন শিক্ষার্থী নিষ্ক্রিয় বা সক্রিয় করতে পারবেন।");
    return;
  }

  const message = newStatus
    ? "এই শিক্ষার্থীকে আবার সক্রিয় করতে চান?"
    : "এই শিক্ষার্থীকে নিষ্ক্রিয় করতে চান?";
  if (!confirm(message)) return;

  const { error } = await sb
    .from("students")
    .update({ is_active: newStatus })
    .eq("id", id);

  if (error) {
    alert("শিক্ষার্থীর অবস্থা পরিবর্তন করা যায়নি: " + error.message);
    return;
  }

  alert(newStatus
    ? "শিক্ষার্থীকে আবার সক্রিয় করা হয়েছে।"
    : "শিক্ষার্থীকে নিষ্ক্রিয় করা হয়েছে।");

  await list("students", "", newStatus);
}

window.toggleStudentStatus = toggleStudentStatus;
console.log("LIST FUNCTION TEST:", typeof list);

start();
