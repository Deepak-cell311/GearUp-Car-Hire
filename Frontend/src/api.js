import axios from "axios";

export const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "http://localhost:5000",
  timeout: 20000
});
export const bearer = (token) => ({ headers: { Authorization: `Bearer ${token}` } });
