const bookingModel = require("../models/booking.model")

const createBooking = async (req, res) => {
     try {
          
       const newBooking = new bookingModel(req.body);
       await newBooking.save();
       res.status(201).json({ message: 'Booking created successfully', booking: newBooking });
     } catch (error) {
       res.status(400).json({ message: 'Error creating booking', error: error.message });
     }
};
   
module.exports = {createBooking}