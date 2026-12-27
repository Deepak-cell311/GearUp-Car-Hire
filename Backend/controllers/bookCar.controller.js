const Booking = require("../models/booking.model");

const carTypes = new Set(["Audi A1 S-Line", "VW Golf 6", "Toyota Camry", "BMW 320 ModernLine", "Mercedes-Benz GLK", "VW Passat CC"]);
const locations = new Set(["Mumbai", "Gujrat", "Uttar Pradesh", "Haryana", "Noida", "Gurugram", "Chandigarh", "Hyderabad"]);
const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function validatedBooking(body) {
  if (!body || !carTypes.has(body.carType) || !locations.has(body.pickUp) || !locations.has(body.dropOff)) return null;
  const dates = [body.pickTime, body.dropTime];
  if (!dates.every(value => typeof value === "string" && datePattern.test(value))) return null;
  const [pickTime, dropTime] = dates.map(value => new Date(value));
  if (!Number.isFinite(+pickTime) || !Number.isFinite(+dropTime) || pickTime.toISOString() !== dates[0] || dropTime.toISOString() !== dates[1]
    || +pickTime < Date.now() || +dropTime <= +pickTime || +dropTime - +pickTime > 30 * 86400000) return null;
  const age = typeof body.age === "string" && /^\d{1,3}$/.test(body.age) ? Number(body.age) : body.age;
  if (!Number.isInteger(age) || age < 18 || age > 120) return null;
  const result = { carType: body.carType, pickUp: body.pickUp, dropOff: body.dropOff, pickTime, dropTime, age };
  const fields = { name: 100, lastName: 100, phone: 24, email: 254, address: 300, city: 100, zipcode: 20 };
  for (const [field, limit] of Object.entries(fields)) {
    if (typeof body[field] !== "string") return null;
    const value = body[field].trim();
    if (!value || value.length > limit || /[\u0000-\u001f\u007f]/.test(value)) return null;
    result[field] = value;
  }
  if (!/^\+?[\d ()-]{7,24}$/.test(result.phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)) return null;
  result.email = result.email.toLowerCase();
  return result;
}
async function createBooking(req, res) {
  const data = validatedBooking(req.body);
  if (!data) return res.status(400).json({ message: "Enter valid details, a listed car/location and a future rental period of at most 30 days" });
  try {
    const booking = await Booking.create({ ...data, userId: req.userID });
    return res.status(201).json({ message: "Booking request saved (demo only)", bookingId: booking._id.toString() });
  } catch (_) {
    return res.status(500).json({ message: "Booking could not be saved" });
  }
}
async function listBookings(req, res) {
  try {
    const bookings = await Booking.find({ userId: req.userID }).select("carType pickUp dropOff pickTime dropTime createdAt").sort({ createdAt: -1, _id: -1 }).limit(50).lean();
    return res.json({ bookings });
  } catch (_) {
    return res.status(500).json({ message: "Bookings could not be loaded" });
  }
}
module.exports = { createBooking, listBookings };
