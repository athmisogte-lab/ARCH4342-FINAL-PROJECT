const express = require("express");

const app = express();

const server = require("http").createServer(app);

const io = require("socket.io")(server);

app.use(express.static("public"));

io.on("connection", function(socket) {

  console.log("USER CONNECTED");

  // notify others
  socket.broadcast.emit("new-user", socket.id);

  // signaling
  socket.on("signal", function(data) {

    io.to(data.to).emit("signal", {

      from: socket.id,

      signal: data.signal

    });

  });

});

server.listen(3000, "0.0.0.0", function() {

  console.log("SERVER RUNNING");

});