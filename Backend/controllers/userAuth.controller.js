const userModel = require("../models/userAuth.model");

const bcryptjs = require("bcryptjs");

/*--------------------------
     |Login Controller|
--------------------------*/

const signin = async (req, res) => {
  try {
    const { email, password } = req.body;
    const userExist = await userModel.findOne({ email });
    if (!userExist) {
      res.status(400).json({ message: "Invalid credentials" });
    }
       const isMatch = await bcryptjs.compare(password, userExist.password);
       console.log(password);
       
    if (isMatch) {      
        res.status(200).json({
          msg: "Login Successful",
          token: await userExist.generateToken,
          userId: userExist._id.toString(),
        })
      
      }

      else {
        res.status(400).json({message: "Invalid Credentials"})
      }
  }
  catch (error) {
    console.log(error);
  }
};
/*--------------------------
     |Register Controller|
--------------------------*/

const register = async (req, res) => {
  try {
    const { username, password, email } = req.body;
    const userExist = await userModel.findOne({ email });

    if (userExist) {
      return res.status(409).json({ message: "User Already Exist" });
    }

    /* FOR PASSWORD HASHING OR ENCYPRION FROM PLAIN TEXT TO STRING*/
    const hashSalt = await bcryptjs.genSalt(10);
    const hashPassword = await bcryptjs.hash(password, hashSalt);

    const UserCreated = await userModel.create({
      username,
      email,
      password: hashPassword,
    });

    res.status(200).json({
      msg: UserCreated,
      token: await UserCreated.generateToken,
      userId: UserCreated._id.toString(),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "An error occurred while processing your request" });
  }
};


module.exports = { register, signin };
