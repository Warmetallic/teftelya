# Инструменты «Тефтели»

Мелодии, партии сопровождения и аранжировки восьми биомов написаны для игры. Отдельные ноты и удары взяты из Versilian Community Sample Library. Издатель распространяет записи под CC0. [Страница библиотеки и условия использования](https://versilian-studios.com/vcsl/)

Исходные записи на зафиксированной версии VCSL:

- [Страмстик, щипок пальцем](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Composite%20Chordophones/Strumstick/Finger)
- [Малая народная арфа](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Composite%20Chordophones/Folk%20Harp)
- [Теноровая блокфлейта](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Tenor%20Recorder/Sustain)
- [Смычковый псалтерий](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Psaltery%2C%20Bowed%20and%20Plucked/LongBow)
- [Рамочный барабан, открытый и приглушённый удары](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Frame%20Drum)

Имена исходных WAV, их звучащие высоты и параметры обработки приведены в `tools/pack_instruments.py`. Для пересборки из скачанных WAV запустите `python3 tools/pack_instruments.py <каталог-с-WAV>`. Нужны NumPy и FFmpeg.

В игру входит 18 монофонических записей с частотой 22 050 Гц. Браузер один раз распаковывает каждую используемую ноту и воспроизводит партии из общего набора. Для прослушивания тех же аранжировок в MP3 запустите `node tools/render_audio.js`.
