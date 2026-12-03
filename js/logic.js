(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.MISLogic = api;
})(typeof globalThis === "undefined" ? this : globalThis, function () {
  const DAY_MS = 86400000;
  const pad = n => String(n).padStart(2, "0");
  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

  function fromParts(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) || year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return "";
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
    return `${year}-${pad(month)}-${pad(day)}`;
  }

  function toISO(value) {
    if (value instanceof Date && Number.isFinite(value.getTime())) return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
    const match = String(value ?? "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? fromParts(+match[1], +match[2], +match[3]) : "";
  }

  function dateFromISO(value) {
    const iso = toISO(value);
    if (!iso) return null;
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  }

  function parseImportDate(value) {
    if (value == null || value === "") return "";
    if (typeof value === "number" && Number.isFinite(value)) {
      const serial = Math.floor(value);
      if (serial < 1 || serial > 200000) return "";
      if (serial === 60) return ""; // Excel's fictitious 29-Feb-1900.
      const epoch = serial < 60 ? Date.UTC(1899, 11, 31) : Date.UTC(1899, 11, 30);
      const date = new Date(epoch + serial * DAY_MS);
      return fromParts(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    }
    const text = String(value).trim();
    let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T|\s)/);
    if (match) return fromParts(+match[1], +match[2], +match[3]);
    match = text.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{2}|\d{4})$/);
    if (match) {
      const month = MONTHS[match[2].toLowerCase()];
      const rawYear = +match[3];
      const year = match[3].length === 2 ? (rawYear < 50 ? 2000 + rawYear : 1900 + rawYear) : rawYear;
      return fromParts(year, month, +match[1]);
    }
    match = text.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/);
    if (match) {
      const rawYear = +match[3];
      const year = match[3].length === 2 ? (rawYear < 50 ? 2000 + rawYear : 1900 + rawYear) : rawYear;
      return fromParts(year, +match[2], +match[1]);
    }
    return "";
  }

  function todayInTimezone(now = new Date(), timeZone = "Asia/Kolkata") {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function isWorkingDay(dateValue, calendar = {}) {
    const iso = toISO(dateValue);
    const date = dateFromISO(iso);
    if (!date) return false;
    const weekday = date.getUTCDay();
    if (weekday === 0) return false;
    if (weekday === 6) {
      if (!calendar.saturdayWorking) return false;
      const nth = Math.floor((date.getUTCDate() - 1) / 7) + 1;
      if (calendar.secondFourthSaturdayOff && (nth === 2 || nth === 4)) return false;
    }
    const holidays = new Set((calendar.holidays || calendar.hol || []).map(toISO).filter(Boolean));
    return !holidays.has(iso);
  }

  function addWorkingDays(dateValue, count, calendar = {}) {
    let iso = toISO(dateValue);
    if (!iso || !Number.isInteger(Number(count))) return "";
    let remaining = Math.abs(Number(count));
    const direction = Number(count) < 0 ? -1 : 1;
    while (remaining > 0) {
      const date = dateFromISO(iso);
      date.setUTCDate(date.getUTCDate() + direction);
      iso = toISO(date);
      if (isWorkingDay(iso, calendar)) remaining--;
    }
    return iso;
  }

  function workingDaysBetween(startValue, endValue, calendar = {}) {
    let start = toISO(startValue), end = toISO(endValue);
    if (!start || !end || start === end) return 0;
    let sign = 1;
    if (end < start) { [start, end] = [end, start]; sign = -1; }
    let count = 0;
    for (let date = dateFromISO(start); toISO(date) < end; ) {
      date.setUTCDate(date.getUTCDate() + 1);
      if (isWorkingDay(date, calendar)) count++;
    }
    return sign * count;
  }

  function addCalendarYears(dateValue, count) {
    const date = dateFromISO(dateValue);
    if (!date || !Number.isInteger(Number(count))) return "";
    const year = date.getUTCFullYear() + Number(count);
    const month = date.getUTCMonth();
    const day = Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
    return fromParts(year, month + 1, day);
  }

  function isPrPending(caseRow = {}) {
    if (toISO(caseRow.ud || caseRow.websiteUploadDate)) return false;
    const committee = toISO(caseRow.cd || caseRow.cdp || caseRow.committeeDate);
    const lastPr = toISO(caseRow.lp || caseRow.lastPrDate);
    return !!committee && (!lastPr || lastPr < committee);
  }

  function isDeadlinePending(caseRow = {}, today = todayInTimezone()) {
    if (caseRow.tr || caseRow.w || toISO(caseRow.ud || caseRow.websiteUploadDate)) return false;
    const committee = toISO(caseRow.cd || caseRow.cdp || caseRow.committeeDate);
    const current = toISO(today);
    if (!committee || !current || committee > current) return false;
    return !!caseRow.cm || isPrPending(caseRow);
  }

  function addCalendarDays(dateValue, count) {
    const date = dateFromISO(dateValue);
    if (!date || !Number.isInteger(Number(count))) return "";
    date.setUTCDate(date.getUTCDate() + Number(count));
    return toISO(date);
  }

  function staggerMailDates(dates = {}, today = todayInTimezone()) {
    const current = toISO(today);
    if (!current) return { ...dates };
    const result = { ...dates };
    const firstMail = toISO(result.m1);
    const base = firstMail && firstMail > current ? firstMail : current;
    const reminderOne = toISO(result.r1);
    if (!reminderOne || reminderOne <= base) result.r1 = addCalendarDays(base, 7);
    const reminderTwo = toISO(result.r2);
    if (!reminderTwo || reminderTwo <= result.r1) result.r2 = addCalendarDays(result.r1, 7);
    return result;
  }

  function isPrDone(caseRow = {}) {
    if (toISO(caseRow.ud || caseRow.websiteUploadDate)) return true;
    const committee = toISO(caseRow.cd || caseRow.cdp || caseRow.committeeDate);
    const lastPr = toISO(caseRow.lp || caseRow.lastPrDate);
    return !!committee && !!lastPr && lastPr >= committee;
  }

  function committeeDateForDisplay(caseRow = {}) {
    const committee = toISO(caseRow.cd || caseRow.cdp || caseRow.committeeDate);
    const lastPr = toISO(caseRow.lp || caseRow.lastPrDate);
    return committee && (!lastPr || lastPr < committee) ? committee : "";
  }

  function deadlines(caseRow = {}, calendar = {}) {
    const committee = toISO(caseRow.cd || caseRow.cdp || caseRow.committeeDate);
    if (!committee) return { ratingLetterToClient: "", pressReleaseToClient: "", websiteUpload: "" };
    return {
      ratingLetterToClient: addWorkingDays(committee, 1, calendar),
      pressReleaseToClient: addWorkingDays(committee, 1, calendar),
      websiteUpload: addWorkingDays(committee, 7, calendar)
    };
  }

  function deadlineStatus(item, today = todayInTimezone()) {
    const due = typeof item === "string" ? toISO(item) : toISO(item && (item.due || item.dueDate));
    const done = typeof item === "object" && item && (item.completed || item.done || item.completedAt);
    if (done) return "Done";
    if (!due) return "Not due";
    const current = toISO(today);
    if (!current || due > current) return "Not due";
    return due === current ? "Due today" : "Overdue";
  }

  function viewMembership(caseRow = {}, today = todayInTimezone()) {
    const views = ["All", "Insights"];
    if (caseRow.ncd) views.push("NCD");
    if (!caseRow.tr && !caseRow.w && isDeadlinePending(caseRow, today)) views.push("Deadlines");
    if (caseRow.inCommittee || caseRow.selectedForCommittee || caseRow.inBasket) views.push("Committee");
    return views;
  }

  function formatDate(value) {
    const date = dateFromISO(value);
    return date ? new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" }).format(date) : "–";
  }

  function parseEmailAddresses(value) {
    const seen = new Set();
    return String(value ?? "").split(/[;,]+/).map(address => address.trim()).filter(address => {
      if (!address) return false;
      const key = address.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function isValidEmailList(value) {
    const addresses = parseEmailAddresses(value);
    return addresses.length > 0 && addresses.every(address => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(address));
  }

  function formatEmailHeader(value) {
    return parseEmailAddresses(value).join(", ");
  }

  function formatOutlookRecipients(value) {
    return parseEmailAddresses(value).join("; ");
  }


  function parseEml(raw){
 const split=s=>{const i=s.search(/\r?\n\r?\n/);return i<0?[s,""]:[s.slice(0,i),s.slice(i).replace(/^\r?\n/,"")]},head=s=>{const h={};s.replace(/\r?\n[ \t]+/g," ").split(/\r?\n/).forEach(l=>{const i=l.indexOf(":");if(i>0)h[l.slice(0,i).toLowerCase()]=l.slice(i+1).trim()});return h},decode=s=>{const b=s.replace(/=\r?\n/g,"").replace(/=([\da-f]{2})/gi,(_,x)=>String.fromCharCode(parseInt(x,16)));return new TextDecoder("windows-1252").decode(Uint8Array.from(b,c=>c.charCodeAt(0)))};
 const parts=(s,out=[])=>{const [hs,body]=split(s),h=head(hs),ct=h["content-type"]||"text/plain",boundary=ct.match(/boundary="?([^";]+)"?/i)?.[1];if(boundary){body.split("--"+boundary).slice(1).forEach(p=>{if(!p.startsWith("--"))parts(p.replace(/^\r?\n/,"").replace(/\r?\n$/, ""),out)});return out}const enc=h["content-transfer-encoding"]?.toLowerCase(),bytes=enc==="base64"?Uint8Array.from(atob(body.replace(/\s/g,"")),c=>c.charCodeAt(0)):null,filename=h["content-disposition"]?.match(/filename\*?=(?:UTF-8|\")?([^\";\r\n]+)/i)?.[1]||ct.match(/name="?([^";]+)"?/i)?.[1],cid=h["content-id"]?.replace(/[<>]/g,"");out.push({type:ct.split(";")[0].toLowerCase(),text:enc==="quoted-printable"?decode(body):bytes?new TextDecoder("utf-8").decode(bytes):body,bytes,filename,cid,disposition:h["content-disposition"]||""});return out};
 const [rawHeaders]=split(raw),headers=head(rawHeaders),p=parts(raw),getHeader=n=>{const v=headers[n]||"",m=v.match(/^=\?([^?]+)\?([bq])\?([^?]*)\?=$/i);if(!m)return v;try{return m[2].toLowerCase()==="b"?new TextDecoder(m[1]).decode(Uint8Array.from(atob(m[3]),c=>c.charCodeAt(0))):decode(m[3].replace(/_/g," "))}catch{return v}};
 let html=p.find(x=>x.type==="text/html")?.text||"",text=p.find(x=>x.type==="text/plain")?.text||html.replace(/<br\s*\/?\s*>/gi,"\n").replace(/<[^>]+>/g,"");for(const x of p){if(x.cid&&x.bytes)html=html.replace(new RegExp("cid:"+x.cid.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi"),"data:"+x.type+";base64,"+btoa(String.fromCharCode(...x.bytes)))}
 const att=p.find(x=>x.filename&&x.bytes&&/attachment/i.test(x.disposition));return{from:getHeader("from"),cc:getHeader("cc"),subj:getHeader("subject"),html,text,att:att?{name:att.filename,type:att.type,b64:btoa(String.fromCharCode(...att.bytes))}:null};
}

  return Object.freeze({ toISO, dateFromISO, parseImportDate, todayInTimezone, isWorkingDay, addWorkingDays, workingDaysBetween, addCalendarYears, isPrPending, isDeadlinePending, staggerMailDates, isPrDone, committeeDateForDisplay, deadlines, deadlineStatus, viewMembership, formatDate, parseEmailAddresses, isValidEmailList, formatEmailHeader, formatOutlookRecipients, parseEml });
});
