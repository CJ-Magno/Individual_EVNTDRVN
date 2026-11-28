const formatDate = date => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0"),
].join("-");

const addMonths = (date, months) => {
  const result = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(date.getDate(), lastDay));
  return result;
};

export const getExpiryBoundaries = (referenceDate = new Date()) => {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );

  return {
    today: formatDate(today),
    oneMonth: formatDate(addMonths(today, 1)),
    twoMonths: formatDate(addMonths(today, 2)),
  };
};

export const getExpirationStatus = (expirationDate, referenceDate = new Date()) => {
  const { oneMonth, twoMonths } = getExpiryBoundaries(referenceDate);
  if (expirationDate <= oneMonth) return "expired";
  if (expirationDate <= twoMonths) return "warning";
  return "good";
};

export const daysUntilExpiration = (expirationDate, referenceDate = new Date()) => {
  const [year, month, day] = expirationDate.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = getExpiryBoundaries(referenceDate)
    .today.split("-")
    .map(Number);
  const expiration = Date.UTC(year, month - 1, day);
  const today = Date.UTC(todayYear, todayMonth - 1, todayDay);
  return Math.round((expiration - today) / 86400000);
};
