const jwt = require('jsonwebtoken')
const user = require('../models/user-model')


const authMiddleware = async(req, res, next) => {
     const token = req.header("Authorization")
     
     if (!token) {
          return res.status(400).json({message: "Unauthorized HTTP, token not provided"})
     }
     
     const jwtToken = token.replace('Bearer', "").trim()
     console.log("token from auth middleware", jwtToken);
     
     try {
          const isVerified = jwt.verify(jwtToken, process.env.JWT_SECRET_KEY)
          console.log(isVerified)

          const userData = await user.findOne({ email: isVerified.email }).select({ password: 0}) 
          console.log("User data from AuthMiddleware : ", userData)

          req.user = userData
          req.token = token 
          req.userID = userData._id
          next()
     } catch (error) {
          res.status(400).json({message: "Unauthorized HTTP, token not provided"})
     }
}  


module.exports = authMiddleware  