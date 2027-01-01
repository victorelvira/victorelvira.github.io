// Where the live control panel (nyc/panel.html) writes and the page reads: a Firebase Realtime Database.
// Nothing here is secret: the key only names the project; who may write is decided by the database's rules.
// Empty db = no remote control: the page uses the timetable of live.js alone.
var live_remote = {
  db: "https://nyc-live-fd4b0-default-rtdb.europe-west1.firebasedatabase.app",
  key: "AIzaSyBzOuJerPXuoOh6-UtpirHhGoMQR6iUJHE",
  auth: "https://identitytoolkit.googleapis.com/v1",
  token: "https://securetoken.googleapis.com/v1/token"
};
