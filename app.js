const canvas = document.getElementById('drawCanvas');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

const words = [
  'Дом', 'Солнце', 'Дерево', 'Рыба', 'Машина',
  'Облако', 'Цветок', 'Чашка', 'Звезда', 'Кошка'
];

let round = 0, score = 0, correct = 0, attempts = 0;
let seconds = 20, timerId = null;
let drawing = false, erasing = false;
let strokes = [], currentStroke = [], roundDone = false;
let classifier = null, modelReady = false;

const translations = {
  'house': 'Дом',
  'home': 'Дом',
  'sun': 'Солнце',
  'tree': 'Дерево',
  'palm tree': 'Пальма',
  'fish': 'Рыба',
  'car': 'Машина',
  'automobile': 'Машина',
  'cloud': 'Облако',
  'flower': 'Цветок',
  'rose': 'Роза',
  'cup': 'Чашка',
  'coffee cup': 'Чашка',
  'mug': 'Кружка',
  'star': 'Звезда',
  'cat': 'Кошка',
  'dog': 'Собака',
  'bird': 'Птица',
  'face': 'Лицо',
  'smiley face': 'Улыбающееся лицо',
  'apple': 'Яблоко',
  'banana': 'Банан',
  'carrot': 'Морковь',
  'bicycle': 'Велосипед',
  'airplane': 'Самолёт',
  'house plant': 'Комнатное растение'
};

function translate(label) {
  const key = String(label || '')
    .toLowerCase()
    .trim()
    .replace(/^(a|an|the)\s+/, '');

  return translations[key] || 'Другой рисунок';
}

function translate(label) {
  let key = label.toLowerCase().replace(/^the /,'').trim();
  return translations[key] || label;
}

function setupCanvas() {
  ctx.fillStyle = '#f7f8fc';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}
setupCanvas();

function point(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x:(e.clientX-r.left)*canvas.width/r.width,
    y:(e.clientY-r.top)*canvas.height/r.height
  };
}

function drawDot(p) {
  ctx.fillStyle = erasing ? '#f7f8fc' : '#222a3a';
  ctx.beginPath();
  ctx.arc(p.x,p.y,erasing?17:Number($('brushSize').value)/2,0,Math.PI*2);
  ctx.fill();
}

canvas.addEventListener('pointerdown', e => {
  if(roundDone) return;
  drawing = true;
  canvas.setPointerCapture(e.pointerId);
  const p = point(e);
  currentStroke = [p];
  drawDot(p);
  $('canvasHint').classList.add('hide');
});

canvas.addEventListener('pointermove', e => {
  if(!drawing) return;
  const p = point(e);
  const prev = currentStroke[currentStroke.length-1];
  currentStroke.push(p);
  ctx.strokeStyle = erasing ? '#f7f8fc' : '#222a3a';
  ctx.lineWidth = erasing ? 34 : Number($('brushSize').value);
  ctx.beginPath();
  ctx.moveTo(prev.x,prev.y);
  ctx.lineTo(p.x,p.y);
  ctx.stroke();
});

canvas.addEventListener('pointerup', () => {
  if(drawing) {
    drawing = false;
    if(currentStroke.length) strokes.push({points:currentStroke,erase:erasing});
    currentStroke = [];
  }
});

canvas.addEventListener('pointercancel', () => drawing = false);

function redraw() {
  setupCanvas();
  strokes.forEach(s => {
    const pts = s.points;
    if(!pts.length) return;
    ctx.strokeStyle = s.erase ? '#f7f8fc' : '#222a3a';
    ctx.lineWidth = s.erase ? 34 : Number($('brushSize').value);
    ctx.beginPath();
    ctx.moveTo(pts[0].x,pts[0].y);
    pts.slice(1).forEach(p => ctx.lineTo(p.x,p.y));
    ctx.stroke();
    if(pts.length===1) drawDot(pts[0]);
  });
  $('canvasHint').classList.toggle('hide',strokes.length>0);
}

function clearCanvas() {
  strokes = [];
  currentStroke = [];
  setupCanvas();
  $('canvasHint').classList.remove('hide');
}

$('penBtn').onclick = () => {
  erasing = false;
  $('penBtn').classList.add('active');
  $('eraserBtn').classList.remove('active');
};

$('eraserBtn').onclick = () => {
  erasing = true;
  $('eraserBtn').classList.add('active');
  $('penBtn').classList.remove('active');
};

$('clearBtn').onclick = clearCanvas;
$('undoBtn').onclick = () => {
  strokes.pop();
  redraw();
};

function loadModel() {
  return new Promise((resolve,reject) => {
    if(!window.ml5) {
      reject(new Error('Библиотека ml5 не загружена'));
      return;
    }
    try {
      classifier = ml5.imageClassifier('DoodleNet', () => {
        modelReady = true;
        $('aiStatus').textContent = 'DoodleNet готова к работе';
        resolve();
      });
    } catch(e) {
      reject(e);
    }
    setTimeout(() => {
      if(!modelReady) reject(new Error('Время загрузки модели истекло'));
    },60000);
  });
}

function prepareImage() {
  const data = ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let minX=canvas.width,minY=canvas.height,maxX=0,maxY=0,found=false;

  for(let y=0;y<canvas.height;y+=2) {
    for(let x=0;x<canvas.width;x+=2) {
      const i=(y*canvas.width+x)*4;
      if(data[i]<190 && data[i+1]<190 && data[i+2]<190) {
        found=true;
        minX=Math.min(minX,x); minY=Math.min(minY,y);
        maxX=Math.max(maxX,x); maxY=Math.max(maxY,y);
      }
    }
  }

  if(!found) return null;

  const pad=25;
  minX=Math.max(0,minX-pad);
  minY=Math.max(0,minY-pad);
  maxX=Math.min(canvas.width,maxX+pad);
  maxY=Math.min(canvas.height,maxY+pad);

  const w=maxX-minX, h=maxY-minY, side=Math.max(w,h);
  const image=document.createElement('canvas');
  image.width=280; image.height=280;
  const c=image.getContext('2d');
  c.fillStyle='#fff';
  c.fillRect(0,0,280,280);

  const scale=230/side;
  c.drawImage(canvas,minX,minY,w,h,
    (280-w*scale)/2,(280-h*scale)/2,w*scale,h*scale);

  return image;
}

function classify(image) {
  return new Promise((resolve,reject) => {
    classifier.classify(image,(err,results) => {
      if(err) return reject(err);
      if(!results || !results.length) return reject(new Error('Нет результатов'));
      resolve(results.slice(0,5).map(r => ({
        label:r.label,
        guess:translate(r.label),
        confidence:Number(r.confidence)||0
      })));
    });
  });
}

function updateStats() {
  $('score').textContent=score;
  $('totalScore').textContent=score;
  $('correctCount').textContent=correct;
  $('attemptCount').textContent=attempts;
}

function startTimer() {
  clearInterval(timerId);
  seconds=20;
  updateTimer();
  timerId=setInterval(() => {
    seconds--;
    updateTimer();
    if(seconds<=0) {
      clearInterval(timerId);
      finishRound(true);
    }
  },1000);
}

function updateTimer() {
  $('timer').textContent='00:'+String(seconds).padStart(2,'0');
  $('timerBar').style.width=(seconds/20*100)+'%';
}

function newRound() {
  if(round>=5) return showFinal();
  roundDone=false;
  clearCanvas();
  $('roundLabel').textContent=`РАУНД ${round+1} / 5`;
  $('taskWord').textContent=words[Math.floor(Math.random()*words.length)];
  $('aiStatus').textContent='Готова анализировать рисунок';
  $('aiResult').textContent='Жду твой рисунок...';
  $('guessBtn').disabled=false;
  startTimer();
}

async function startGame() {
  $('startBtn').disabled=true;
  $('startBtn').textContent='Загружаю нейросеть...';
  $('aiStatus').textContent='Загружаю DoodleNet...';

  try {
    if(!modelReady) await loadModel();
    round=0; score=0; correct=0; attempts=0;
    updateStats();
    $('game').scrollIntoView({behavior:'smooth'});
    newRound();
  } catch(e) {
    $('aiStatus').textContent='Не удалось загрузить модель. Проверь интернет и обнови страницу.';
    alert('DoodleNet не загрузилась. Проверь подключение к интернету.');
  }

  $('startBtn').disabled=false;
  $('startBtn').innerHTML='Начать игру <span>→</span>';
}

async function finishRound(timeout=false) {
  if(roundDone) return;
  roundDone=true;
  clearInterval(timerId);
  attempts++;
  $('guessBtn').disabled=true;
  $('aiStatus').textContent='Нейросеть анализирует рисунок...';

  try {
    const image=prepareImage();
    if(!image) throw new Error('Рисунок не найден');

    const results=await classify(image);
    const best=results[0];
    const target=$('taskWord').textContent;
    const percent=Math.round(best.confidence*100);

    $('aiStatus').textContent='Анализ завершён';
    $('aiResult').textContent=`Моя версия: ${best.guess} · ${percent}%`;

    $('modalSymbol').textContent='✦';
    $('modalTitle').textContent='Вот что распознала нейросеть';
    $('modalText').textContent=
      (timeout?'Время вышло! ':'')+
      `DoodleNet думает, что это «${best.guess}» (${percent}%). `+
      `Твоё задание: «${target}». Другие варианты: `+
      results.slice(1,4).map(r=>r.guess+' ('+
      Math.round(r.confidence*100)+'%)').join(', ')+'.';

    $('correctBtn').style.display='block';
    $('correctBtn').onclick=() => {
      correct++;
      score+=100;
      updateStats();
      $('modalTitle').textContent='Спасибо за обратную связь!';
      $('modalText').textContent='Твоя оценка учтена!';
      $('correctBtn').style.display='none';
    };

  } catch(e) {
    $('aiStatus').textContent=e.message;
    $('modalTitle').textContent='Не получилось распознать';
    $('modalText').textContent='Попробуй нарисовать крупнее и понятнее. Убедись, что модель загрузилась.';
    $('correctBtn').style.display='none';
  }

  $('resultModal').classList.remove('hidden');
}

$('startBtn').onclick=startGame;

$('guessBtn').onclick=() => {
  if(!strokes.length) {
    $('aiStatus').textContent='Сначала нарисуй что-нибудь!';
    return;
  }
  finishRound();
};

$('skipBtn').onclick=() => {
  if(roundDone) return;
  roundDone=true;
  clearInterval(timerId);
  attempts++;
  $('modalTitle').textContent='Задание пропущено';
  $('modalText').textContent='Правильный ответ: '+$('taskWord').textContent;
  $('correctBtn').style.display='none';
  $('resultModal').classList.remove('hidden');
  updateStats();
};

$('closeModal').onclick=() => $('resultModal').classList.add('hidden');

$('nextBtn').onclick=() => {
  $('resultModal').classList.add('hidden');
  round++;
  newRound();
};

function showFinal() {
  $('modalTitle').textContent='Раунды завершены!';
  $('modalSymbol').textContent='🏆';
  $('modalText').textContent=`Твой результат: ${score} очков. Попыток: ${attempts}.`;
  $('correctBtn').style.display='none';
  $('nextBtn').textContent='Играть ещё раз';
  $('nextBtn').onclick=() => {
    $('resultModal').classList.add('hidden');
    $('nextBtn').textContent='Следующее задание →';
    round=0; score=0; correct=0; attempts=0;
    updateStats();
    newRound();
  };
  $('resultModal').classList.remove('hidden');
}
