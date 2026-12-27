const User = require("../models/userAuth.model");
const Booking = require("../models/booking.model");
const userRows = [];
const bookingRows = [];

User.findOne = filter => ({
  select: async () => userRows.find(row => row.email === filter.email) || null,
  then: resolve => Promise.resolve(userRows.find(row => row.email === filter.email) || null).then(resolve)
});
User.findById = async id => userRows.find(row => row._id.toString() === id) || null;
User.create = async data => {
  if (userRows.some(row => row.email === data.email)) throw Object.assign(new Error("duplicate"), { code: 11000 });
  const doc = new User(data);
  await doc.validate();
  userRows.push(doc);
  return doc;
};
Booking.create = async data => {
  const doc = new Booking(data);
  await doc.validate();
  bookingRows.push(doc.toObject());
  return doc;
};
Booking.find = filter => {
  let rows = bookingRows.filter(row => String(row.userId) === String(filter.userId));
  return {
    select(fields) {
      const allowed = fields.split(" ");
      rows = rows.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => key === "_id" || allowed.includes(key))));
      return this;
    },
    sort() { rows.reverse(); return this; },
    limit(n) { rows = rows.slice(0, n); return this; },
    lean: async () => rows
  };
};
module.exports = { userRows, bookingRows };
