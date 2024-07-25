const mongoose = require("mongoose");
require('dotenv').config()
// const mongoURI = "mongodb+srv://GearUpCarHire:2sEZuG7Dve!RF$T@gearupcarhire.udmuvqp.mongodb.net/GearUpCarHire"
const mongoURI = process.env.MONGO_URI

// mongoose.connect(mongoURI)
const connectDB = async () => {
     
  try {
    await mongoose.connect(mongoURI);
    console.log("Connection Stablished With Database");
  }
  
  catch (error) {
    console.log(error)
    process.exit(0)
  }
  
}
module.exports = connectDB;
