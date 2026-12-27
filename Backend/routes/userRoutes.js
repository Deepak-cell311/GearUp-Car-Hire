const router = require("express").Router();
const { register, signin } = require("../controllers/userAuth.controller");
const { createBooking, listBookings } = require("../controllers/bookCar.controller");
const auth = require("../middleWare/userAuthMiddleWare");

router.post("/register", register);
router.post("/signin", signin);
router.get("/booking", auth, listBookings);
router.post("/booking", auth, createBooking);
module.exports = router;
