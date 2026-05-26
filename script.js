const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// --- CONFIGURATION DU JEU ---
const width = canvas.width;
const height = canvas.height;
const laneWidth = width / 3;

// --- LE JOUEUR ---
const player = {
    lane: 1, 
    y: height - 80,
    width: 50,
    height: 50
};

// --- CHARGEMENT DES IMAGES ---
const playerImage = new Image();
playerImage.src = 'ma-skin.png'; 

// Configuration des 5 types d'ennemis avec leurs stats
const enemyProfiles = [
    { id: 1, src: 'tete1.png', hp: 1,   points: 10,  bonusAmmo: 3 },
    { id: 2, src: 'tete2.png', hp: 5,   points: 30,  bonusAmmo: 8 },
    { id: 3, src: 'tete3.png', hp: 10,  points: 50,  bonusAmmo: 15 },
    { id: 4, src: 'tete4.png', hp: 30,  points: 150, bonusAmmo: 30 },
    { id: 5, src: 'tete5.png', hp: 100, points: 500, bonusAmmo: 80 }
];

// Pré-chargement des images
enemyProfiles.forEach(profile => {
    profile.img = new Image();
    profile.img.src = profile.src;
});

// --- VARIABLES DU JEU ---
let enemies = [];
let bullets = [];
let score = 0;
let gameOver = false;
let spawnTimer = 0;

// --- VARIABLES DU MODE SULFATEUSE & ÉCONOMIE ---
let ammo = 30;          
let baseEnemySpeed = 3; 
let maxEnemySpeed = 6;  
let shootInterval = null;         // Chrono tir automatique mobile
let keyboardShootInterval = null; // Chrono tir automatique PC
const FIRE_RATE = 75;             // Cadence de tir à 75ms !

// --- COMMANDES CLAVIER (PC) ---
window.addEventListener("keydown", (e) => {
    if (gameOver) {
        if (e.key === "r" || e.key === "R") restartGame();
        return;
    }
    
    if (e.key === "ArrowLeft" && player.lane > 0) player.lane--;
    if (e.key === "ArrowRight" && player.lane < 2) player.lane++;
    
    // Si on reste appuyé sur Espace ou Flèche Haut (et qu'on ne tire pas déjà)
    if ((e.key === " " || e.key === "ArrowUp") && !keyboardShootInterval) {
        shoot(); // Premier tir instantané
        keyboardShootInterval = setInterval(shoot, FIRE_RATE); // Mode rafale
    }
});

window.addEventListener("keyup", (e) => {
    if (e.key === " " || e.key === "ArrowUp") {
        clearInterval(keyboardShootInterval);
        keyboardShootInterval = null;
    }
});

// --- COMMANDES TACTILES (Pour Téléphone) ---
document.getElementById("btn-left").addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (!gameOver && player.lane > 0) player.lane--;
});

document.getElementById("btn-right").addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (!gameOver && player.lane < 2) player.lane++;
});

// Quand on POSE le doigt sur le bouton TIRER
document.getElementById("btn-shoot").addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (gameOver) {
        restartGame();
        return;
    }

    if (!shootInterval) {
        shoot(); // Premier tir direct
        shootInterval = setInterval(shoot, FIRE_RATE); // Mode rafale mobile
    }
});

// Quand on ENLÈVE le doigt (ou que le doigt glisse)
const stopShooting = (e) => {
    e.preventDefault();
    clearInterval(shootInterval);
    shootInterval = null;
};
document.getElementById("btn-shoot").addEventListener("touchend", stopShooting);
document.getElementById("btn-shoot").addEventListener("touchcancel", stopShooting);


// --- FONCTION DE TIR ---
function shoot() {
    if (ammo <= 0) return; 

    ammo--; 
    updateUI();

    const bulletX = player.lane * laneWidth + laneWidth / 2 - 4;
    bullets.push({
        x: bulletX,
        y: player.y,
        width: 8,
        height: 15,
        speed: 10 // Légèrement accéléré pour suivre la cadence
    });
}

// --- LOGIQUE DE SPAWN DES ENNEMIS ---
function spawnEnemy() {
    const randomLane = Math.floor(Math.random() * 3);
    
    let chosenProfile;
    const rand = Math.random();
    
    if (score >= 300 && rand < 0.07) { 
        chosenProfile = enemyProfiles[4]; // Boss
    } else if (score >= 100 && rand < 0.18) {
        chosenProfile = enemyProfiles[3]; // Tête 4
    } else if (rand < 0.40) {
        chosenProfile = enemyProfiles[0]; // Tête 1
    } else if (rand < 0.75) {
        chosenProfile = enemyProfiles[1]; // Tête 2
    } else {
        chosenProfile = enemyProfiles[2]; // Tête 3
    }

    // Sécurité paliers de score
    if ((chosenProfile.id === 4 && score < 100) || (chosenProfile.id === 5 && score < 300)) {
        chosenProfile = enemyProfiles[0];
    }

    enemies.push({
        lane: randomLane,
        y: -60,
        width: 55,
        height: 55,
        speed: chosenProfile.id === 5 ? baseEnemySpeed * 0.6 : baseEnemySpeed, 
        image: chosenProfile.img,
        hp: chosenProfile.hp,
        maxHp: chosenProfile.hp, 
        points: chosenProfile.points,
        bonusAmmo: chosenProfile.bonusAmmo,
        id: chosenProfile.id
    });
}

function updateUI() {
    document.getElementById("score").innerHTML = `Score : ${score} | Balles : ${ammo}`;
}

function restartGame() {
    clearInterval(shootInterval);
    clearInterval(keyboardShootInterval);
    shootInterval = null;
    keyboardShootInterval = null;
    enemies = [];
    bullets = [];
    score = 0;
    ammo = 30;          
    baseEnemySpeed = 3; 
    gameOver = false;
    player.lane = 1;
    spawnTimer = 0;
    updateUI();
    gameLoop();
}

// --- BOUCLE PRINCIPALE (60 FPS) ---
function gameLoop() {
    ctx.clearRect(0, 0, width, height);

    // 1. Dessiner les voies
    ctx.strokeStyle = "#444";
    ctx.lineWidth = 2;
    for (let i = 1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * laneWidth, 0);
        ctx.lineTo(i * laneWidth, height);
        ctx.stroke();
    }

    // 2. Spawn des têtes
    spawnTimer++;
    let spawnInterval = Math.max(30, 55 - (baseEnemySpeed - 3) * 5);
    if (spawnTimer > spawnInterval) { 
        spawnEnemy();
        spawnTimer = 0;
    }

    // 3. Dessiner joueur
    const playerX = player.lane * laneWidth + (laneWidth - player.width) / 2;
    ctx.drawImage(playerImage, playerX, player.y, player.width, player.height);

    // 4. Gérer les balles
    ctx.fillStyle = "#ffcc00"; 
    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].y -= bullets[i].speed;
        ctx.fillRect(bullets[i].x, bullets[i].y, bullets[i].width, bullets[i].height);
        if (bullets[i].y < 0) bullets.splice(i, 1);
    }

    // 5. Gérer les ennemis
    for (let i = enemies.length - 1; i >= 0; i--) {
        let e = enemies[i];
        e.y += e.speed; 
        
        const enemyX = e.lane * laneWidth + (laneWidth - e.width) / 2;
        
        if (e.image) {
            ctx.drawImage(e.image, enemyX, e.y, e.width, e.height);
        }

        // Barre de vie si HP > 1
        if (e.hp > 1) {
            ctx.fillStyle = "red";
            ctx.fillRect(enemyX, e.y - 10, e.width, 5);
            ctx.fillStyle = "green";
            const healthWidth = (e.hp / e.maxHp) * e.width;
            ctx.fillRect(enemyX, e.y - 10, healthWidth, 5);
        }

        if (e.y > height) {
            enemies.splice(i, 1);
            continue; 
        }

        // Collision Joueur touché
        if (e.lane === player.lane && e.y + e.height > player.y && e.y < player.y + player.height) {
            gameOver = true;
        }

        // Collision Balle sur Ennemi
        for (let j = bullets.length - 1; j >= 0; j--) {
            let b = bullets[j];
            const bulletLane = Math.floor(b.x / laneWidth);

            if (bulletLane === e.lane && b.y < e.y + e.height && b.y + b.height > e.y) {
                bullets.splice(j, 1); 
                e.hp--; 

                if (e.hp <= 0) {
                    score += e.points;
                    ammo += e.bonusAmmo; 
                    
                    if (score % 100 <= 10 && score > 0) { 
                        if (baseEnemySpeed < maxEnemySpeed) baseEnemySpeed += 0.4;
                    }

                    enemies.splice(i, 1); 
                    updateUI();
                    break; 
                }
            }
        }
    }

    // 6. Game Over
    if (gameOver) {
        // Arrêt des tirs auto si on meurt
        clearInterval(shootInterval);
        clearInterval(keyboardShootInterval);
        
        ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
        ctx.fillRect(0, 0, width, height);
        
        ctx.fillStyle = "#ff3333";
        ctx.font = "bold 32px Arial";
        ctx.textAlign = "center";
        ctx.fillText("GAME OVER", width / 2, height / 2 - 20);
        
        ctx.fillStyle = "white";
        ctx.font = "16px Arial";
        ctx.fillText(`Score final : ${score}`, width / 2, height / 2 + 15);
        ctx.fillText("Maintiens TIRER ou appuie sur 'R' / 'Espace'", width / 2, height / 2 + 45);
    } else {
        requestAnimationFrame(gameLoop);
    }
}

updateUI();
gameLoop();