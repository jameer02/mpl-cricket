const express = require("express");
const http = require("http");
const session = require("express-session");
const { Server } = require("socket.io");
const bcrypt = require("bcryptjs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

app.use(express.json({limit:"8mb"}));
app.use(express.urlencoded({extended:true}));
app.use(session({
  secret: process.env.SESSION_SECRET || "change-this-secret-before-deploying",
  resave:false, saveUninitialized:false,
  cookie:{httpOnly:true, sameSite:"lax", secure:false, maxAge: 8*60*60*1000}
}));
app.use(express.static(path.join(__dirname,"public")));

const users = [
  {id:"admin",username:"admin",password:bcrypt.hashSync("admin123",10),role:"admin",name:"Tournament Admin"},
  {id:"team1",username:"team_a",password:bcrypt.hashSync("team123",10),role:"team",teamId:"t1",name:"Royal Strikers"},
  {id:"team2",username:"team_b",password:bcrypt.hashSync("team123",10),role:"team",teamId:"t2",name:"Thunder XI"},
  {id:"team3",username:"team_c",password:bcrypt.hashSync("team123",10),role:"team",teamId:"t3",name:"Warriors CC"}
];
let teams = [
  {id:"t1",name:"Royal Strikers",short:"RS",color:"#f59e0b",purse:20000,spent:0,players:[]},
  {id:"t2",name:"Thunder XI",short:"TX",color:"#38bdf8",purse:20000,spent:0,players:[]},
  {id:"t3",name:"Warriors CC",short:"WC",color:"#a78bfa",purse:20000,spent:0,players:[]}
];
let players = [
  {id:"p1",name:"Arjun Reddy",age:23,phone:"",category:"All-rounder",batting:"Right-hand",bowling:"Right-arm fast",basePrice:1000,photo:"",status:"approved",sold:false},
  {id:"p2",name:"Kiran Kumar",age:21,phone:"",category:"Batsman",batting:"Left-hand",bowling:"None",basePrice:800,photo:"",status:"approved",sold:false},
  {id:"p3",name:"Rahul Varma",age:24,phone:"",category:"Bowler",batting:"Right-hand",bowling:"Left-arm spin",basePrice:700,photo:"",status:"approved",sold:false},
  {id:"p4",name:"Sai Teja",age:22,phone:"",category:"Wicketkeeper",batting:"Right-hand",bowling:"None",basePrice:900,photo:"",status:"approved",sold:false}
];
let auction = {active:false,currentPlayerId:null,currentBid:0,highestTeamId:null,bidHistory:[],endsAt:null};

function publicUser(u){return {id:u.id,username:u.username,role:u.role,teamId:u.teamId||null,name:u.name};}
function snapshot(){
  return {teams,players,auction,stats:{
    registered:players.length,approved:players.filter(p=>p.status==="approved").length,
    sold:players.filter(p=>p.sold).length,remaining:players.filter(p=>p.status==="approved"&&!p.sold).length
  }};
}
function broadcast(){io.emit("state",snapshot());}
function auth(req,res,next){if(!req.session.user)return res.status(401).json({error:"Please log in."});next();}
function admin(req,res,next){if(!req.session.user||req.session.user.role!=="admin")return res.status(403).json({error:"Admin access required."});next();}
function teamUser(req,res,next){if(!req.session.user||req.session.user.role!=="team")return res.status(403).json({error:"Team owner access required."});next();}

app.post("/api/login",async(req,res)=>{
  const {username,password}=req.body||{};
  const user=users.find(u=>u.username===String(username||"").trim());
  if(!user||!await bcrypt.compare(String(password||""),user.password))return res.status(401).json({error:"Invalid username or password."});
  req.session.user=publicUser(user);res.json({user:req.session.user});
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/me",(req,res)=>res.json({user:req.session.user||null}));
app.get("/api/state",(req,res)=>res.json(snapshot()));
app.post("/api/register",(req,res)=>{
  const {name,age,phone,category,batting,bowling,basePrice,photo}=req.body||{};
  if(!name||!phone||!category||!batting||!bowling)return res.status(400).json({error:"Please complete all required fields."});
  if(String(photo||"").length>5_000_000)return res.status(413).json({error:"Photo is too large. Use an image under 3 MB."});
  const player={id:"p"+Date.now()+Math.random().toString(16).slice(2,6),name:String(name).trim(),age:Number(age)||null,phone:String(phone).trim(),category,batting,bowling,basePrice:Math.max(0,Number(basePrice)||500),photo:photo||"",status:"pending",sold:false};
  players.push(player);broadcast();res.status(201).json({message:"Registration submitted. Waiting for admin approval."});
});
app.post("/api/players/:id/approve",admin,(req,res)=>{
  const p=players.find(x=>x.id===req.params.id);if(!p)return res.status(404).json({error:"Player not found."});
  p.status="approved";broadcast();res.json({ok:true});
});
app.post("/api/players/:id/reject",admin,(req,res)=>{
  const p=players.find(x=>x.id===req.params.id);if(!p)return res.status(404).json({error:"Player not found."});
  if(auction.currentPlayerId===p.id)return res.status(400).json({error:"Cannot reject a player in the active auction."});
  p.status="rejected";broadcast();res.json({ok:true});
});
app.post("/api/auction/start",admin,(req,res)=>{
  const p=players.find(x=>x.id===req.body.playerId);
  if(!p||p.status!=="approved"||p.sold)return res.status(400).json({error:"Choose an approved, unsold player."});
  if(auction.active)return res.status(400).json({error:"Finish the current auction first."});
  auction={active:true,currentPlayerId:p.id,currentBid:p.basePrice,highestTeamId:null,bidHistory:[],endsAt:Date.now()+30000};
  broadcast();res.json({ok:true});
});
app.post("/api/auction/bid",teamUser,(req,res)=>{
  if(!auction.active)return res.status(400).json({error:"No active auction."});
  const team=teams.find(t=>t.id===req.session.user.teamId);
  const p=players.find(x=>x.id===auction.currentPlayerId);
  const amount=Number(req.body.amount);
  const min=auction.currentBid+(auction.currentBid<1000?100:500);
  if(!team||!p)return res.status(400).json({error:"Auction state unavailable."});
  if(!Number.isFinite(amount)||amount<min)return res.status(400).json({error:`Minimum next bid is ₹${min.toLocaleString("en-IN")}.`});
  if(team.purse-team.spent<amount)return res.status(400).json({error:"Your team does not have enough purse for this bid."});
  auction.currentBid=amount;auction.highestTeamId=team.id;
  auction.bidHistory.unshift({teamId:team.id,teamName:team.name,amount,at:Date.now()});
  auction.endsAt=Date.now()+15000;
  broadcast();res.json({ok:true});
});
app.post("/api/auction/finish",admin,(req,res)=>{
  if(!auction.active)return res.status(400).json({error:"No active auction."});
  const p=players.find(x=>x.id===auction.currentPlayerId);
  const team=teams.find(t=>t.id===auction.highestTeamId);
  const sold=!!team;
  if(sold){
    if(team.purse-team.spent<auction.currentBid)return res.status(400).json({error:"Winning team purse is no longer sufficient."});
    team.spent+=auction.currentBid;team.players.push({playerId:p.id,price:auction.currentBid});p.sold=true;p.soldTo=team.id;p.soldPrice=auction.currentBid;
  }
  const result={sold,player:p.name,team:team?.name||null,price:sold?auction.currentBid:0};
  auction={active:false,currentPlayerId:null,currentBid:0,highestTeamId:null,bidHistory:[],endsAt:null};
  broadcast();res.json({result});
});
io.on("connection",socket=>{socket.emit("state",snapshot());});
server.listen(PORT,()=>console.log(`Cricket Auction Pro running at http://localhost:${PORT}`));
