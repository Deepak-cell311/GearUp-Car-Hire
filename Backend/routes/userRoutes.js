const express = require("express")
const {register, signin} = require("../controllers/userAuth.controller")
const app = express()
const router = express.Router()
const {createBooking} = require('../controllers/bookCar.controller');


router.route('/register').post(register);
router.route('/signin').post(signin);


// router.post('/booking', async (req, res) => {
//   try {
//     const newBooking = new Booking(req.body);
//     await newBooking.save();
//     res.status(201).json({ message: 'Booking created successfully', booking: newBooking });
//   } catch (error) {
//     res.status(400).json({ message: 'Error creating booking', error: error.message });
//   }
// });

router.route('/booking').post(createBooking);

module.exports = router