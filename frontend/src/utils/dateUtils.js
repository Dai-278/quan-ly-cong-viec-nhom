export const formatVietnamDateTime = (rawDate) => {
  if (!rawDate) return '';

  const str = String(rawDate).trim();
  let normalized = str;

  // Chuỗi chuẩn MySQL "YYYY-MM-DD HH:mm:ss" (UTC)
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(str)) {
    normalized = str.replace(' ', 'T') + 'Z';
  }
  // Chuỗi Backend đã format sẵn dạng "DD/MM/YYYY HH:mm AM/PM" hoặc "DD/MM/YYYY HH:mm" (UTC)
  else {
    const vnMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
    if (vnMatch) {
      let [, day, month, year, hourStr, minute, second = '00', meridiem] = vnMatch;
      let hour = parseInt(hourStr, 10);
      if (meridiem) {
        const mer = meridiem.toUpperCase();
        if (mer === 'PM' && hour < 12) hour += 12;
        if (mer === 'AM' && hour === 12) hour = 0;
      }
      normalized = `${year}-${month}-${day}T${String(hour).padStart(2, '0')}:${minute}:${second}Z`;
    }
  }

  const date = new Date(normalized);
  if (isNaN(date.getTime())) return str;

  return date.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour12: false,
  });
};