// Pizdiuk Online - Firebase Multiplayer
const suits = ["♠","♥","♦","♣"];
const values = ["6","7","8","9","10","J","Q","K","A"];

let playerId = ""; // "player1" or "player2"
let playerName = "";
let opponentName = "";

let deck = [];
let player = [];
let opponent = [];
let tableCard = null;
let skipNextTurn = false;

// Firebase config - REPLACE WITH YOUR PROJECT
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT.firebaseio.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "xxx",
  appId: "xxx"
};

const app = firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// --- Helper ---
function cardColor(card){
    return (card.suit==="♥"||card.suit==="♦") ? "red":"";
}

// --- Join Game ---
function joinGame(){
    playerName = document.getElementById("playerName").value || "Player";

    db.ref('game/players').once('value').then(snapshot=>{
        const data = snapshot.val() || {};
        if(!data.player1){
            playerId = "player1";
            db.ref('game/players/player1').set({name:playerName});
        } else if(!data.player2){
            playerId = "player2";
            db.ref('game/players/player2').set({name:playerName});
        } else {
            alert("Game already full!");
            return;
        }

        // Listen for both players
        db.ref('game/players').on('value', snap=>{
            const players = snap.val() || {};
            if(players.player1 && players.player2){
                document.getElementById("gameArea").style.display = "block";
                document.querySelector("input").style.display = "none";
                document.querySelector("button").style.display = "none";

                opponentName = playerId === "player1" ? players.player2.name : players.player1.name;

                startGameFirebase();
            } else {
                document.getElementById("status").innerText = "Waiting for another player...";
            }
        });
    });
}

// --- Start / Reset Game ---
function startGameFirebase(){
    if(playerId==="player1"){
        // Initialize deck
        let newDeck = [];
        suits.forEach(suit=>{ values.forEach(value=>{ newDeck.push({value,value,suit}) })});
        newDeck.sort(()=>Math.random()-0.5);

        let player1Hand = newDeck.splice(0,5);
        let player2Hand = newDeck.splice(0,5);
        let table = newDeck.pop();

        db.ref('game/state').set({
            deck: newDeck,
            player1Hand,
            player2Hand,
            tableCard: table,
            turn: "player1",
            skipNextTurn: false
        });
    }

    listenGame();
}

// --- Listen for game changes ---
function listenGame(){
    db.ref('game/state').on('value', snapshot=>{
        const data = snapshot.val();
        if(!data) return;

        tableCard = data.tableCard;
        deck = data.deck;
        skipNextTurn = data.skipNextTurn || false;

        if(playerId==="player1"){
            player = data.player1Hand;
            opponent = data.player2Hand;
        } else {
            player = data.player2Hand;
            opponent = data.player1Hand;
        }

        render();

        if(checkWinFirebase()) return;

        if(data.turn === playerId){
            if(skipNextTurn){
                document.getElementById("status").innerText = "You must skip this turn!";
            } else {
                document.getElementById("status").innerText = "Your turn";
            }
        } else {
            document.getElementById("status").innerText = "Opponent's turn";
        }
    });
}

// --- Render ---
function render(){
    document.getElementById("tableCard").innerHTML = tableCard.value + tableCard.suit;
    document.getElementById("opponentCount").innerText = opponent.length;

    let html="";
    player.forEach((card,index)=>{
        html+=`<div class="card ${cardColor(card)}" onclick="playCardFirebase(${index})">
        ${card.value}${card.suit}</div>`;
    });
    document.getElementById("playerHand").innerHTML = html;
}

// --- Check Win ---
function checkWinFirebase(){
    if(player.length===0){
        document.getElementById("status").innerText="🎉 You win!";
        return true;
    }
    if(opponent.length===0){
        document.getElementById("status").innerText="💀 Opponent wins!";
        return true;
    }
    return false;
}

// --- Play card ---
function playCardFirebase(index){
    if(skipNextTurn) return;

    db.ref('game/state').once('value').then(snapshot=>{
        const data = snapshot.val();
        if(data.turn !== playerId) return;

        let card = player[index];
        if(card.value !== tableCard.value && card.suit !== tableCard.suit) return;

        player.splice(index,1);
        tableCard = card;

        let drawCount = 0;
        if(card.value==="6") drawCount=1;
        if(card.value==="7") drawCount=2;
        if(card.value==="9" && card.suit==="♦") drawCount=5;

        let opponentHand = (playerId==="player1") ? data.player2Hand : data.player1Hand;
        for(let i=0;i<drawCount;i++){
            if(data.deck.length>0){
                opponentHand.push(data.deck.pop());
            }
        }
        let skip = drawCount>0;

        let update = {
            deck: data.deck,
            tableCard: tableCard,
            turn: skip ? data.turn : (playerId==="player1"?"player2":"player1"),
            skipNextTurn: skip
        };

        if(playerId==="player1"){
            update.player1Hand = player;
            update.player2Hand = opponentHand;
        } else {
            update.player2Hand = player;
            update.player1Hand = opponentHand;
        }

        db.ref('game/state').set(update);
    });
}

// --- Draw card ---
function drawCard(){
    if(skipNextTurn) return;

    db.ref('game/state').once('value').then(snapshot=>{
        const data = snapshot.val();
        if(data.turn !== playerId) return;
        if(data.deck.length===0) return;

        player.push(data.deck.pop());

        let update = {
            deck: data.deck,
            tableCard: data.tableCard,
            turn: (playerId==="player1"?"player2":"player1"),
            skipNextTurn: false
        };
        if(playerId==="player1"){
            update.player1Hand = player;
            update.player2Hand = opponent;
        } else {
            update.player2Hand = player;
            update.player1Hand = opponent;
        }

        db.ref('game/state').set(update);
    });
}

// --- Restart game ---
function restartGame(){
    if(playerId==="player1") startGameFirebase();
}