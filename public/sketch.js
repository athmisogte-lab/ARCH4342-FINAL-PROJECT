// 1. ΚΑΘΟΛΙΚΕΣ ΜΕΤΑΒΛΗΤΕΣ
let socket;//μεταβλητή για τη σύνδεση με τον server μέσω Socket.IO
let myVideo;//μεταβλητή για το βίντεο του host
let peers = {};//αντικείμενο που θα κρατάει τις συνδέσεις peer με τους άλλους χρήστες
let streams = [];//array που θα κρατάει όλα τα βίντεο streams (του host και των άλλων χρηστών)
let handPose;//μεταβλητή για αναγνώριση χειρονομιών ml5
let hands = []; //array που περιέχει τα χέρια που εμφανίζονται στην κάμερα

// Ύψος χεριών και έλεγχοι για νότες
let Hands = {
  leftYPosition: 0,
  rightYPosition: 0,

//έλεγχοι αριστερού χεριού  
  leftThumbIndexTouch: false,
  leftThumbMiddleTouch: false,
  leftThumbRingTouch: false,
  leftThumbPinkyTouch: false,
//έλεγχοι δεξιού χεριού
  rightThumbIndexTouch: false,
  rightThumbMiddleTouch: false,
  rightThumbRingTouch: false,
  rightThumbPinkyTouch: false,
};

// 2. ΔΕΔΟΜΕΝΑ & ΗΧΗΤΙΚΑ ΟΡΓΑΝΑ
//δημιουργία array με αποθηκευμένες ως objects τις νότες και τις πληροφορίες αυτών (ονομασία, συχνότητα, προυπόθεση ενεργοποίησης, χέρι που την ελέγχει)
const notesData = [
  { noteName: "Do", freq: 261.63, trigger: "leftThumbIndexTouch", hand: "left" },
  { noteName: "Re", freq: 293.66, trigger: "leftThumbMiddleTouch", hand: "left" },
  { noteName: "Mi", freq: 329.63, trigger: "leftThumbRingTouch", hand: "left" },
  { noteName: "Fa", freq: 349.23, trigger: "leftThumbPinkyTouch", hand: "left" },
  { noteName: "Sol", freq: 392.0, trigger: "rightThumbIndexTouch", hand: "right" },
  { noteName: "La", freq: 440.0, trigger: "rightThumbMiddleTouch", hand: "right" },
  { noteName: "Si", freq: 493.88, trigger: "rightThumbRingTouch", hand: "right" },
  { noteName: "HighDo", freq: 523.25, trigger: "rightThumbPinkyTouch", hand: "right" },
];

//συνάρτηση δημιουργίας ενός object με αποθηκευμένες ιδιότητες και συναρτήσεις 
//το οποίο θα αποτελέσει τα ψηφιακά μουσικά μας όγανα
function createInstrument() {
  return {
//δημιουργία μιας άδειας θέσης για την ιδιότητα ηλεκτρονικού ταλαντωτή (oscillator)    
    osc: null,
//συνάρτηση αρχικής δημιουργίας ημιτονικού ηχητικού κύματος μέσω ταλαντωτή από τη βιβλιοθήκη της p5.sound (θα κληθεί στο setup)    
    init: function () {
      this.osc = new p5.Oscillator("sine");
//ξεκινάει να παίζει ο ήχος, αρχικά με μηδενική ένταση      
      this.osc.start();
      this.osc.amp(0);
    },

//συνάρτηση που παίζει τις νότες με καθορισμένη συχνότητα και ένταση    
    playNote: function (frequency, volume) {
      this.osc.freq(frequency, 0.1);//ομαλή μετάβαση συχνότητας σε 0.1 δευτερόλεπτα
      this.osc.amp(volume, 0.1);//ομαλή μετάβαση έντασης σε 0.1 δευτερόλεπτα
    },
//συνάρτηση που μηδενίζει την ένταση του ήχου με ομαλή μετάβαση σε 0.2 δευτερόλεπτα όταν δεν ανιχνεύεται καμία νότα  
    stopNote: function () {
      this.osc.amp(0, 0.2);
    },
  };
}
//δημιουργία του οργάνου του ίδιου του χρήστη και ενός αντικειμένου για τα όργανα των άλλων χρηστών
let myInstrument = createInstrument();
let remoteInstruments = {};

// 3. P5.JS SETUP & PRELOAD
//Αρχικοποίηση μοντέλου HandPose με ανεστραμμένη είσοδο βίντεο
function preload() {
  handPose = ml5.handPose({ flipped: true });
}
//Συνάρτηση που καλείται κάθε φορά που το μοντέλο HandPose ανιχνεύει χέρια στην κάμερα
function gotHands(results) {
  hands = results;
}

function setup() {
// Δημιουργία καμβά που καλύπτει ολόκληρο το παράθυρο και τοποθέτηση του πίσω από τα βίντεο  
  let cnv = createCanvas(windowWidth, windowHeight);
  cnv.style("position", "absolute");
  cnv.style("top", "0");
  cnv.style("left", "0");
  cnv.style("z-index", "10"); 

  socket = io();

// local camera + mic
// Δημιουργία ροής βίντεο με καθορισμένες διαστάσεις και ενεργοποιημένο ήχο
  myVideo = createCapture({ 
    video: { width: windowWidth, height: windowHeight }, 
    audio: true 
  }, function() {
  // Ξεκινάει η ανίχνευση χειρονομιών στην κάμερα του host 
    handPose.detectStart(myVideo, gotHands);
  });
// Ρυθμίσεις για το βίντεο του host (muted, autoplay, inline play, mirrored) 
  myVideo.elt.muted = true;
  myVideo.elt.autoplay = true;
  myVideo.elt.playsInline = true;
  myVideo.style("object-fit", "cover");
  myVideo.style("transform", "scaleX(-1)");
  myVideo.style("position", "absolute");
  
  streams.push(myVideo);
  updateLayout();
//Αρχικοποίηση του οργάνου όταν ξεκινάει το πρόγραμμα
  myInstrument.init();

// WebRTC Sockets
//Όταν λάβουμε σήμα για νέο χρήστη, δημιουργούμε μια νέα σύνδεση peer με αυτόν
  socket.on("new-user", function(id) { connectToNewUser(id); });
  socket.on("signal", function(data) {
    if (!peers[data.from]) {
      let peer = createPeer(false, data.from);
      peer.signal(data.signal);
    } else {
      peers[data.from].signal(data.signal);
    }
  });
}

// 4. DRAW LOOP & ΛΟΓΙΚΗ
function draw() {
  clear(); 
// Κάνει τον καμβά διάφανο για να φαίνονται όλα τα βίντεο από πίσω

//Υπολογισμός των διαστάσεων των βίντεο όταν συνδέεται νέος χρήστης
  let total = streams.length;
  let cols = ceil(sqrt(total));
  let rows = ceil(total / cols);
  let camW = windowWidth / cols;
  let camH = windowHeight / rows;

//Θέση της κάμερας του host
  let myCamX = 0;
  let myCamY = 0;

//διαστάσεις της κάμερας του host 
  let vw = myVideo.elt.videoWidth || windowWidth;
  let vh = myVideo.elt.videoHeight || windowHeight;

//επαναφορά όλων των χειρονομιών σε false, ώστε να υπολογιστούν ξανά στο τρέχον frame
  resetStates();

//Σχεδιάζουμε τις κουκίδες για τον εντοπισμό των χεριών
//Αν το χέρι είναι αριστερό, αποθηκεύουμε το ύψος του καρπού
  for (let hand of hands) {
    if (hand.handedness === "Left") {
      Hands.leftYPosition = hand.keypoints[0].y;
    } else {
//αλλιώς του δεξιού χεριού      
      Hands.rightYPosition = hand.keypoints[0].y;
    }
    
    drawHand(hand, myCamX, myCamY, camW, camH, vw, vh);//σχεδίαση χεριού
    detectTouches(hand, myCamX, myCamY, camW, camH, vw, vh);//έλεγχος για επαφή αντίχειρα με δάχτυλα
  }

  // --- ΛΟΓΙΚΗ ΠΑΡΑΓΩΓΗΣ ΗΧΟΥ ---
//Αρχικά θέτουμε με μεταβλητή πως δεν ακουμπάνε τα δάχτυλα μεταξύ τους. Ο έλεγχος ακολουθεί μετά   
  let isAnyFingerTouching = false;
//Ελέγχουμε τις νότες του Array επαναλαμβανόμενα ώστε να ελέγξουμε εάν ακουμπάει κάποιο δάχτυλο με αντίχειρα
  for (let i = 0; i < notesData.length; i++) {
//παίρνουμε την τρέχουσα νότα της επανάληψης    
    let currentNote = notesData[i];
//έλεγχος για κάθε τρέχουσα νότα εάν το trigger είναι true
    if (Hands[currentNote.trigger] === true) {
//αν ναι, παίρνουμε το ύψος του αντίστοιχου χεριού      
      let currentY = (currentNote.hand === "left") ? Hands.leftYPosition : Hands.rightYPosition;
//Κλήση της συνάρτησης υπολογισμού έντασης       
      let currentVolume = calculateVolume(currentY, vh);
//Κλήση συνάρτησης που παίζει την τρέχουσα νότα στον υπολογιστή 
      myInstrument.playNote(currentNote.freq, currentVolume);
      isAnyFingerTouching = true;//θέτουμε πως αλουμπάνε τα δάχτυλα
//Μετατροπή δεδομένων της νότας σε κείμενο
      let musicData = JSON.stringify({ type: "music", freq: currentNote.freq, vol: currentVolume });
//Αποστολή νότας που παίζεται σε άλλους χρήστες      
      for (let peerId in peers) {
        if (peers[peerId] && peers[peerId].connected) {
//Στέλνουμε τα δεδομένα της νότας σε όλους τους συνδεδεμένους χρήστες μέσω WebRTC Data Channels 
        peers[peerId].send(musicData);
        }
      }
      break; 
    }
  }
//Αν τελείωσε το loop και δεν ακουμπάει κανένα δάχτυλο 
  if (isAnyFingerTouching === false) {
    myInstrument.stopNote();//Τερματισμός ήχου χρήστη
//Στέλνουμε αίτημα stop στους άλλους χρήστες για να σβήσει η νότα μας και σε αυτούς
    let stopData = JSON.stringify({ type: "stop" });
    for (let peerId in peers) {
      if (peers[peerId] && peers[peerId].connected) {
        peers[peerId].send(stopData);
      }
    }
  }
}
//Συνάρτηση ενεργοποίησης ήχου στον browser
function mousePressed() {
  userStartAudio();
}
//Συνάρτηση υπολογισμού έντασης (από 0.0 εώς 1.0)
function calculateVolume(yPos, videoHeight) {
//Καθορισμός conditionals για την αποφυγή προβλημάτων όσον αφορά την αναγνώριση της θέσης του χεριού  
  if (yPos < 0) yPos = 0;
  if (yPos > videoHeight) yPos = videoHeight;
//Χρήση του map για να μετατρέψουμε το ύψος του χεριού σε τιμή έντασης μεταξύ 0.0 και 1.0 (όσο πιο ψηλά είναι το χέρι, τόσο πιο δυνατά παίζει η νότα) 
  return map(yPos, 0, videoHeight, 1.0, 0.0);
}

// 5. WEBRTC & ΒΙΝΤΕΟΚΛΗΣΗ
function connectToNewUser(id) {
  createPeer(true, id);
}
//Συνάρτηση που δημιουργεί ένα νέο peer για κάθε νέο χρήστη που συνδέεται, με καθορισμένη ροή βίντεο και ήχου, και ρυθμίζει τα γεγονότα για την ανταλλαγή σημάτων και ροών
function createPeer(initiator, id) {
  let localStream = myVideo.elt.srcObject || myVideo.stream;

  let peer = new SimplePeer({
    initiator: initiator,
    trickle: false,
    stream: localStream
  });
//Ρύθμιση των γεγονότων των χρηστών που συνδέονται μέσω WebRTC 
  setupPeerEvents(id, peer);
//Όταν ο peer δημιουργήσει ένα σήμα, το στέλνουμε στον server για να το προωθήσει στους άλλους
  peer.on("signal", function(signal) {
    socket.emit("signal", { to: id, signal: signal });
  });
//Όταν λάβουμε ένα stream από έναν άλλο χρήστη, δημιουργούμε ένα νέο video element
  peer.on("stream", function(stream) {
    let video = createVideo([]);
    video.elt.srcObject = stream;
    video.elt.autoplay = true;
    video.elt.playsInline = true;
    video.elt.volume = 1;
    video.elt.muted = false; 
//το βίντεο είναι mirrored    
    video.style("object-fit", "cover");
    video.style("transform", "scaleX(-1)");
    video.style("position", "absolute");
//Προσθέτουμε το νέο βίντεο στη λίστα των streams για να εμφανιστεί στην οθόνη    
    streams.push(video);
    updateLayout(); // Ξαναφτιάχνεται το grid για να μπει νέος χρήστης
  });

  peers[id] = peer;
  return peer;
}
//Συνάρτηση που αναδιατάσσει τα βίντεο σε ένα grid κάθε φορά που συνδέεται ή αποσυνδέεται ένας χρήστης
function updateLayout() {
  let total = streams.length;
  let cols = ceil(sqrt(total));
  let rows = ceil(total / cols);
  let camW = windowWidth / cols;
  let camH = windowHeight / rows;
//Θέση και μέγεθος κάθε βίντεο στο grid
  for (let i = 0; i < streams.length; i++) {
    let x = (i % cols) * camW;
    let y = floor(i / cols) * camH;
    streams[i].size(camW, camH);
    streams[i].position(x, y);
  }
}
//Όταν αλλάζει το μέγεθος του παραθύρου, αναδιατάσσουμε τα βίντεο για να προσαρμοστούν στις νέες διαστάσεις
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateLayout();
}

// 6. ΔΙΚΤΥΑΚΟ ΚΟΜΜΑΤΙ & ΛΗΨΗ ΗΧΟΥ
//Συνάρτηση που ρυθμίζει τα γεγονότα για κάθε peer που συνδέεται, όπως λήψη δεδομένων νότας και χειρισμός αποσύνδεσης
function setupPeerEvents(peerId, peer) {
  peer.on('connect', function() {
    console.log("Σύνδεση δεδομένων έτοιμη με: " + peerId);
  });

  peer.on('data', function(data) {
    let message = JSON.parse(data);
 //Αν δεν υπάρχει ήδη όργανο για τον συγκεκριμένο peer, δημιουργούμε ένα νέο και το αρχικοποιούμε   
    if (!remoteInstruments[peerId]) {
      remoteInstruments[peerId] = createInstrument();
      remoteInstruments[peerId].init();
    }
 //Εκτέλεση εντολών ανάλογα με το μήνυμα   
    if (message.type === "music") {
      remoteInstruments[peerId].playNote(message.freq, message.vol);
    }
    if (message.type === "stop") {
      remoteInstruments[peerId].stopNote();
    }
  });
//Οταν ένας peer αποσυνδεθεί, σταματάμε το όργανο που αντιστοιχεί σε αυτόν και αφαιρούμε το βίντεο του από τη λίστα των streams
  peer.on('close', function() {
    if (remoteInstruments[peerId]) {
      remoteInstruments[peerId].stopNote();
      delete remoteInstruments[peerId];
    }
    
// Αφαίρεση του βίντεο που έκλεισε από τη λίστα streams
    for (let i = streams.length - 1; i >= 0; i--) {
       if (peers[peerId] && streams[i].elt.srcObject === peers[peerId].stream) {
          streams[i].remove();
          streams.splice(i, 1);
       }
    }
    
    delete peers[peerId];
    updateLayout(); // Αναδιάταξη του grid χωρίς το άτομο που βγήκε
  });
}

// 7. ΜΑΘΗΜΑΤΙΚΕΣ ΣΥΝΑΡΤΗΣΕΙΣ ΕΥΘΥΓΡΑΜΜΙΣΗΣ
//Συνάρτηση που μετατρέπει τις συντεταγμένες των σημείων του χεριού από τις διαστάσεις της κάμερας στις διαστάσεις του καμβά
function getCanvasCoords(ptX, ptY, camX, camY, camW, camH, vw, vh) {
  let scaleX = camW / vw;
  let scaleY = camH / vh;
  let scale = max(scaleX, scaleY);

  let offsetX = camX + (camW - vw * scale) / 2;
  let offsetY = camY + (camH - vh * scale) / 2;

  let x = ptX * scale + offsetX;
  let y = ptY * scale + offsetY;
  
  return { x: x, y: y };
}
// 8. ΣΥΝΑΡΤΗΣΕΙΣ ΣΧΕΔΙΑΣΜΟΥ & ΑΝΙΧΝΕΥΣΗΣ
function drawHand(hand, camX, camY, camW, camH, vw, vh) {
  for (let point of hand.keypoints) {
//αν το χέρι είναι αριστερό, τα σημεία είναι φούξια, αλλιώς κίτρινα    
    if(hand.handedness === "Left"){ fill(255, 0, 255); } 
    else { fill(255, 255, 0); }//αλλιώς κίτρινα
    noStroke();
    
    let coords = getCanvasCoords(point.x, point.y, camX, camY, camW, camH, vw, vh);
    circle(coords.x, coords.y, 12);
  }
}

function detectTouches(hand, camX, camY, camW, camH, vw, vh) {
  let thumb = hand.keypoints[4];//αντίχειρας και άκρα δαχτύλων
  let fingers = [ hand.keypoints[8], hand.keypoints[12], hand.keypoints[16], hand.keypoints[20] ];
  let threshold = 40; 

// Ελέγχουμε την απόσταση μεταξύ του αντίχειρα και κάθε δαχτύλου
  for (let i = 0; i < fingers.length; i++) {
// αν η απόσταση είναι μικρότερη από 25 pixels   
    let d = dist(thumb.x, thumb.y, fingers[i].x, fingers[i].y);
    if (d < threshold) {//επιλογή χρώματος ανάλογα με το δάχτυλο και το χέρι που ανιχνεύεται
      fill(getColorByFinger(i, hand.handedness));
      noStroke();
//σχεδίαση κύκλου στο σημείο επαφής       
      let coords = getCanvasCoords(thumb.x, thumb.y, camX, camY, camW, camH, vw, vh);
      circle(coords.x, coords.y, 30);
//ενημέρωση της κατάστασης της χειρονομίας για την τρέχουσα επαφή      
      updateGesture(hand.handedness, i);
    }
  }
}
//επιλογή χρώματος ανάλογα με το χέρι και το δάχτυλο που έρχεται σε επαφή με τιν αντίχειρα
function getColorByFinger(i, handType) {
  if (handType === "Left") {
    if (i === 0) return color(255, 0, 0);//δείκτης κόκκινο
    if (i === 1) return color(0, 255, 255);//μέσος κυανό
    if (i === 2) return color(255, 255, 0);//παραμέσος κίτρινο
    if (i === 3) return color(255, 100, 0);//μικρός πορτοκαλί
  } else {
    if (i === 0) return color(255, 0, 255);//δείκτης φούξια
    if (i === 1) return color(0, 0, 255);//μέσος μπλε
    if (i === 2) return color(0, 255, 0);//παραμέσος πράσινο
    if (i === 3) return color(255, 255, 255);//μικρός λευκό
  }
  return color(100);
}
//ενημέρωση της κατάστασης της χειρονομίας για την τρέχουσα επαφή
function updateGesture(handType, fingerIndex) {
  if (handType === "Left") {
    if (fingerIndex === 0) Hands.leftThumbIndexTouch = true;
    if (fingerIndex === 1) Hands.leftThumbMiddleTouch = true;
    if (fingerIndex === 2) Hands.leftThumbRingTouch = true;
    if (fingerIndex === 3) Hands.leftThumbPinkyTouch = true;
  } else {
    if (fingerIndex === 0) Hands.rightThumbIndexTouch = true;
    if (fingerIndex === 1) Hands.rightThumbMiddleTouch = true;
    if (fingerIndex === 2) Hands.rightThumbRingTouch = true;
    if (fingerIndex === 3) Hands.rightThumbPinkyTouch = true;
  }
}

// Επαναφέρει τις καταστάσεις σε κάθε frame πριν τις νέες ανιχνεύσεις
function resetStates() {
  Hands.leftThumbIndexTouch = false;
  Hands.leftThumbMiddleTouch = false;
  Hands.leftThumbRingTouch = false;
  Hands.leftThumbPinkyTouch = false;
  Hands.rightThumbIndexTouch = false;
  Hands.rightThumbMiddleTouch = false;
  Hands.rightThumbRingTouch = false;
  Hands.rightThumbPinkyTouch = false;
}