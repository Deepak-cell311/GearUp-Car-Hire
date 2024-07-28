const express = require("express");
const cors = require("cors");
const app = express();
const path = require("path");
const userRoutes = require("./routes/userRoutes");
const connectDB = require("./database/db");


app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

const corsOption = {
  origin: "https://gear-up-car-hire.vercel.app/",
  methods: "GET, POST, PUT, DELETE, HEAD, PATCH",
  credentials: true,
};
app.use(cors(corsOption));

app.get('/', (req, res) => {
     res.status(200).json({message: "API is running"})
})
app.use("/api/user", userRoutes);     // for login and register


connectDB().then(() => {
  const port = 5000;
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
});
