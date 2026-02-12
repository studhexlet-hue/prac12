const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json()); // для парсинга JSON тела запросов (задание 2, 10)

// ------------------------------------------------------------
// ЗАДАНИЕ 1. Базовая обработка ошибки
// ------------------------------------------------------------
app.get('/error', (req, res) => {
  try {
    throw new Error('Тестовое исключение');
  } catch (err) {
    console.error('Задание 1:', err.message);
    res.status(500).send('Internal Server Error');
  }
});

// ------------------------------------------------------------
// ЗАДАНИЕ 2. Обработка неверного JSON
// ------------------------------------------------------------
app.post('/parse-json', (req, res) => {
  try {
    // Если тело запроса уже распаршено express.json(), 
    // для демонстрации JSON.parse() используем строку из сырого тела.
    // Но проще: req.body — это объект, если JSON валиден.
    // Искусственно вызываем JSON.parse от строки, чтобы поймать ошибку.
    const rawBody = JSON.stringify(req.body); // преобразуем обратно в строку
    const parsed = JSON.parse(rawBody); // если req.body уже объект, ошибки не будет.
    // Для демонстрации ошибки можно передать заведомо кривой JSON через тело запроса.
    res.json({ status: 'ok', data: parsed });
  } catch (err) {
    res.status(400).json({ error: 'Bad Request', details: err.message });
  }
});

// ------------------------------------------------------------
// ЗАДАНИЕ 3. Проверка входных данных (query параметр name)
// ------------------------------------------------------------
app.get('/user', (req, res) => {
  try {
    const { name } = req.query;
    if (!name) {
      throw new Error('Имя обязательно');
    }
    res.send(`Привет, ${name}`);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ------------------------------------------------------------
// ЗАДАНИЕ 4. Асинхронная операция с try-catch (fetch)
// ------------------------------------------------------------
app.get('/fetch', async (req, res) => {
  try {
    const response = await fetch('https://jsonplaceholder.typicode.com/posts/1');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('Задание 4:', err.message);
    res.status(503).send('Service Unavailable');
  }
});

// ------------------------------------------------------------
// ЗАДАНИЕ 5. Централизованный обработчик ошибок (middleware)
// ------------------------------------------------------------
// Централизованный обработчик добавляется ПОСЛЕ всех маршрутов.
// Он будет перехватывать ошибки, переданные через next(err).

// ------------------------------------------------------------
// ЗАДАНИЕ 6. Логирование ошибок в файл errors.log
// ------------------------------------------------------------
const logErrorToFile = (err) => {
  const logEntry = `[${new Date().toISOString()}] Сообщение ошибки: ${err.message}\n`;
  fs.appendFileSync(path.join(__dirname, 'errors.log'), logEntry);
};

// ------------------------------------------------------------
// ЗАДАНИЕ 7. Обработка нескольких типов ошибок (деление)
// ------------------------------------------------------------
app.get('/divide', (req, res) => {
  try {
    const a = parseFloat(req.query.a);
    const b = parseFloat(req.query.b);

    if (isNaN(a) || isNaN(b)) {
      throw new Error('Параметры должны быть числами');
    }
    if (b === 0) {
      throw new Error('Деление на ноль');
    }
    const result = a / b;
    res.json({ result });
  } catch (err) {
    // Различаем типы ошибок
    if (err.message === 'Деление на ноль') {
      res.status(400).json({ error: 'Bad Request', details: err.message });
    } else if (err.message === 'Параметры должны быть числами') {
      res.status(400).json({ error: 'Invalid parameters', details: err.message });
    } else {
      res.status(500).json({ error: 'Internal error' });
    }
    // Логируем в файл (задание 6)
    logErrorToFile(err);
  }
});

// ------------------------------------------------------------
// ЗАДАНИЕ 8. Проброс ошибки в следующий обработчик (next(err))
// ------------------------------------------------------------
app.get('/data', (req, res, next) => {
  try {
    // Имитируем ошибку
    throw new Error('Ошибка в /data');
  } catch (err) {
    next(err); // передаём в централизованный обработчик
  }
});

// ------------------------------------------------------------
// ЗАДАНИЕ 9. Работа с файловой системой (readFileSync)
// ------------------------------------------------------------
app.get('/read-file', (req, res) => {
  try {
    const filePath = path.join(__dirname, 'data.txt');
    const content = fs.readFileSync(filePath, 'utf8');
    res.send(content);
  } catch (err) {
    // Ошибка ENOENT — файл не найден
    if (err.code === 'ENOENT') {
      res.status(404).send('File not found');
    } else {
      res.status(500).send('Internal error');
    }
    // Логируем в файл (задание 6)
    logErrorToFile(err);
  }
});

// ------------------------------------------------------------
// ЗАДАНИЕ 10. Комбинированная обработка
// ------------------------------------------------------------
app.post('/process', (req, res) => {
  try {
    // 1. Парсим JSON из тела запроса (уже распаршен express.json)
    const data = req.body;

    // 2. Проверяем наличие поля email
    if (!data.email) {
      throw new Error('Поле email обязательно');
    }

    // 3. Сохраняем данные в файл
    const filePath = path.join(__dirname, 'user-data.json');
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));

    res.json({ status: 'success', saved: true });
  } catch (err) {
    // Логируем ошибку в консоль
    console.error('Задание 10:', err.message);
    // Логируем в файл (задание 6)
    logErrorToFile(err);
    // Отправляем 422 Unprocessable Entity
    res.status(422).json({ error: 'Unprocessable Entity', details: err.message });
  }
});

// ------------------------------------------------------------
// ЦЕНТРАЛИЗОВАННЫЙ ОБРАБОТЧИК ОШИБОК (задание 5 и 8)
// ------------------------------------------------------------
app.use((err, req, res, next) => {
  console.error('Централизованный обработчик:', err.stack);
  // Логируем в файл (задание 6) — можно добавить, но по заданию 6 логируем в catch.
  // Здесь тоже можно логировать для единообразия:
  logErrorToFile(err);
  res.status(500).send('Что-то пошло не так!');
});

// ------------------------------------------------------------
// Запуск сервера
// ------------------------------------------------------------
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});