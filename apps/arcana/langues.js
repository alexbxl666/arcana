// SPDX-License-Identifier: GPL-3.0-or-later
// ARCANA - Copyright (C) 2026 Alex (github.com/alexbxl666/arcana)
'use strict';
/**
 * langues.js - les textes en sept langues de plus (0.21.0).
 *
 * Une ligne par texte : le francais d'abord (langue source), puis les colonnes de CODES.
 * L'anglais est dans langue.js. Un texte absent d'ici s'affiche en anglais : les pages
 * de diagnostic restent donc en anglais, pour qu'une photo soit lisible par tous.
 *
 * Traductions faites sans relecture par des natifs : une correction est bienvenue,
 * il suffit de changer le mot dans sa colonne.
 */
const CODES = ['de', 'es', 'it', 'pt', 'nl', 'pl', 'ru'];
const TABLE = [
    // menu
    ['Couleur', 'Farbe', 'Color', 'Colore', 'Cor', 'Kleur', 'Kolor', 'Цвет'],
    ['Couleurs', 'Farben', 'Colores', 'Colori', 'Cores', 'Kleuren', 'Kolory', 'Цвета'],
    ['Gauche', 'Links', 'Izquierda', 'Sinistra', 'Esquerda', 'Links', 'Lewa', 'Слева'],
    ['Centre', 'Mitte', 'Centro', 'Centro', 'Centro', 'Midden', 'Środek', 'Центр'],
    ['Droite', 'Rechts', 'Derecha', 'Destra', 'Direita', 'Rechts', 'Prawa', 'Справа'],
    ['Réglages', 'Einstellungen', 'Ajustes', 'Impostazioni', 'Ajustes', 'Instellingen', 'Ustawienia', 'Настройки'],
    ['Origine', 'Original', 'Original', 'Originale', 'Original', 'Origineel', 'Oryginał', 'Штатный'],
    ['Bande', 'Band', 'Banda', 'Fascia', 'Faixa', 'Band', 'Pasek', 'Полоса'],
    ['Conduite', 'Fahren', 'Conducción', 'Guida', 'Condução', 'Rijden', 'Jazda', 'Езда'],
    ['Modes', 'Modi', 'Modos', 'Modalità', 'Modos', 'Modi', 'Tryby', 'Режимы'],
    ['Options', 'Optionen', 'Opciones', 'Opzioni', 'Opções', 'Opties', 'Opcje', 'Опции'],
    ['Diagnostic', 'Diagnose', 'Diagnóstico', 'Diagnostica', 'Diagnóstico', 'Diagnose', 'Diagnostyka', 'Диагностика'],
    ['Compteur', 'Tacho', 'Cuadro', 'Quadro', 'Painel', 'Teller', 'Zegary', 'Приборы'],
    ['Langue', 'Sprache', 'Idioma', 'Lingua', 'Idioma', 'Taal', 'Język', 'Язык'],
    ['Langue (auto)', 'Sprache (auto)', 'Idioma (auto)', 'Lingua (auto)', 'Idioma (auto)', 'Taal (auto)', 'Język (auto)', 'Язык (авто)'],
    ['Unités', 'Einheiten', 'Unidades', 'Unità', 'Unidades', 'Eenheden', 'Jednostki', 'Единицы'],
    ['Unités (auto)', 'Einheiten (auto)', 'Unidades (auto)', 'Unità (auto)', 'Unidades (auto)', 'Eenheden (auto)', 'Jednostki (auto)', 'Единицы (авто)'],
    ['Ça marche ?', 'Läuft es?', '¿Funciona?', 'Funziona?', 'Funciona?', 'Werkt het?', 'Działa?', 'Работает?'],
    ['Dis-le', 'Sag es', 'Dilo', 'Dillo', 'Diz-nos', 'Zeg het', 'Napisz', 'Напиши'],
    ['Remplacer', 'Ersetzen', 'Reemplazar', 'Sostituisci', 'Substituir', 'Vervangen', 'Zastąp', 'Заменить'],
    ['Touche le favori à remplacer.', 'Tippe auf den Favoriten, der ersetzt werden soll.', 'Toca el favorito que quieres reemplazar.', 'Tocca il preferito da sostituire.', 'Toca no favorito a substituir.', 'Tik op de favoriet die je wilt vervangen.', 'Dotknij ulubionego, który chcesz zastąpić.', 'Нажми на избранное, которое надо заменить.'],
    // couleur
    ['Les deux', 'Beide', 'Ambos', 'Entrambi', 'Ambos', 'Beide', 'Oba', 'Оба'],
    ['Bas', 'Unten', 'Abajo', 'Basso', 'Baixo', 'Onder', 'Dół', 'Низ'],
    ['Haut', 'Oben', 'Arriba', 'Alto', 'Cima', 'Boven', 'Góra', 'Верх'],
    ['Doux', 'Sanft', 'Suave', 'Morbido', 'Suave', 'Zacht', 'Łagodny', 'Мягкий'],
    ['Flash', 'Kräftig', 'Vivo', 'Vivace', 'Vivo', 'Fel', 'Mocny', 'Яркий'],
    ['Style', 'Stil', 'Estilo', 'Stile', 'Estilo', 'Stijl', 'Styl', 'Стиль'],
    ['Une couleur', 'Eine Farbe', 'Un color', 'Un colore', 'Uma cor', 'Eén kleur', 'Jeden kolor', 'Один цвет'],
    ['Dégradé', 'Verlauf', 'Degradado', 'Sfumatura', 'Degradê', 'Verloop', 'Gradient', 'Градиент'],
    ['Presets', 'Vorlagen', 'Preajustes', 'Predefiniti', 'Predefinidos', 'Presets', 'Zestawy', 'Пресеты'],
    ['Pochette', 'Cover', 'Carátula', 'Copertina', 'Capa', 'Hoes', 'Okładka', 'Обложка'],
    ['Couleurs de la chanson en cours', 'Farben des laufenden Songs', 'Colores de la canción actual', 'Colori del brano in corso', 'Cores da música atual', 'Kleuren van het huidige nummer', 'Kolory bieżącego utworu', 'Цвета текущей песни'],
    ['Pochette sans couleur vive', 'Cover ohne kräftige Farbe', 'Carátula sin colores vivos', 'Copertina senza colori vivaci', 'Capa sem cores vivas', 'Hoes zonder felle kleur', 'Okładka bez żywych kolorów', 'На обложке нет ярких цветов'],
    ['Pas encore de pochette', 'Noch kein Cover', 'Aún no hay carátula', 'Ancora nessuna copertina', 'Ainda sem capa', 'Nog geen hoes', 'Brak okładki', 'Обложки пока нет'],
    ['Épaisseur', 'Breite', 'Grosor', 'Spessore', 'Espessura', 'Dikte', 'Grubość', 'Толщина'],
    ['Halo', 'Leuchten', 'Halo', 'Alone', 'Halo', 'Gloed', 'Poświata', 'Свечение'],
    ['Intensité', 'Intensität', 'Intensidad', 'Intensità', 'Intensidade', 'Sterkte', 'Jasność', 'Яркость'],
    ['Gauche-droite', 'Links-rechts', 'Izq.-der.', 'Sinistra-destra', 'Esq.-dir.', 'Links-rechts', 'Lewo-prawo', 'Влево-вправо'],
    ['Haut-bas', 'Oben-unten', 'Arriba-abajo', 'Alto-basso', 'Cima-baixo', 'Boven-onder', 'Góra-dół', 'Вверх-вниз'],
    ['Taille', 'Größe', 'Tamaño', 'Dimensione', 'Tamanho', 'Grootte', 'Rozmiar', 'Размер'],
    ['Recentrer', 'Zentrieren', 'Centrar', 'Ricentra', 'Centrar', 'Centreren', 'Wyśrodkuj', 'По центру'],
    // conduite, modes, options
    ['Suit l\'aiguille', 'Folgt der Nadel', 'Sigue la aguja', 'Segue la lancetta', 'Segue o ponteiro', 'Volgt de naald', 'Za wskazówką', 'За стрелкой'],
    ['Limite de vitesse', 'Tempolimit', 'Límite de velocidad', 'Limite di velocità', 'Limite de velocidade', 'Snelheidslimiet', 'Limit prędkości', 'Лимит скорости'],
    ['Clignotants', 'Blinker', 'Intermitentes', 'Frecce', 'Piscas', 'Knipperlichten', 'Kierunkowskazy', 'Поворотники'],
    ['Passage de rapport', 'Schaltpunkt', 'Cambio de marcha', 'Cambio marcia', 'Troca de mudança', 'Schakelmoment', 'Zmiana biegu', 'Переключение'],
    ['Moteur froid', 'Motor kalt', 'Motor frío', 'Motore freddo', 'Motor frio', 'Koude motor', 'Zimny silnik', 'Холодный мотор'],
    ['Couleurs par mode', 'Farben je Modus', 'Colores por modo', 'Colori per modalità', 'Cores por modo', 'Kleur per modus', 'Kolory trybów', 'Цвета по режимам'],
    ['Non', 'Aus', 'No', 'No', 'Não', 'Uit', 'Nie', 'Нет'],
    ['Oui', 'Ein', 'Sí', 'Sì', 'Sim', 'Aan', 'Tak', 'Да'],
    ['Mes couleurs', 'Meine Farben', 'Mis colores', 'I miei colori', 'As minhas cores', 'Mijn kleuren', 'Moje kolory', 'Мои цвета'],
    ['Page de droite', 'Rechte Seite', 'Página derecha', 'Pagina destra', 'Página direita', 'Rechterpagina', 'Prawa strona', 'Страница справа'],
    ['Palette par BC (2 s)', 'Vorlage per BC (2 s)', 'Colores con BC (2 s)', 'Colori con BC (2 s)', 'Cores com BC (2 s)', 'Kleur via BC (2 s)', 'Kolory przez BC (2 s)', 'Цвета по BC (2 с)'],
    ['Plus douce la nuit', 'Nachts sanfter', 'Más suave de noche', 'Più morbida di notte', 'Mais suave à noite', 'Zachter bij nacht', 'Łagodniej nocą', 'Мягче ночью'],
    // ce que fait une option, dit quand on l'allume
    ['La couleur s\'arrête à l\'aiguille.', 'Die Farbe endet an der Nadel.', 'El color llega hasta la aguja.', 'Il colore arriva fino alla lancetta.', 'A cor vai até ao ponteiro.', 'De kleur stopt bij de naald.', 'Kolor sięga do wskazówki.', 'Цвет доходит до стрелки.'],
    ['Un trait blanc marque la limite sur l\'arc.', 'Ein weißer Strich zeigt das Limit am Bogen.', 'Una marca blanca indica el límite en el arco.', 'Un segno bianco indica il limite sull\'arco.', 'Uma marca branca mostra o limite no arco.', 'Een witte streep toont de limiet op de boog.', 'Biała kreska pokazuje limit na łuku.', 'Белая метка показывает лимит на дуге.'],
    ['Pas encore possible sur un compteur en mph.', 'Bei einem Tacho in mph noch nicht möglich.', 'Aún no disponible en un cuadro en mph.', 'Non ancora disponibile con un quadro in mph.', 'Ainda não disponível num painel em mph.', 'Nog niet mogelijk op een teller in mph.', 'Jeszcze niedostępne na zegarach w mph.', 'Пока недоступно на приборах в mph.'],
    ['Pas encore de limite reçue de la voiture.', 'Noch kein Tempolimit vom Auto erhalten.', 'El coche aún no ha enviado ningún límite.', 'L\'auto non ha ancora inviato un limite.', 'O carro ainda não enviou nenhum limite.', 'Nog geen limiet van de auto ontvangen.', 'Samochód nie podał jeszcze limitu.', 'Машина пока не передала лимит.'],
    ['Orange du côté où tu tournes. Essaie !', 'Orange auf der Seite, zu der du blinkst. Probier es!', 'Naranja en el lado al que giras. ¡Pruébalo!', 'Arancione dal lato in cui giri. Prova!', 'Laranja do lado para onde viras. Experimenta!', 'Oranje aan de kant waar je heen gaat. Probeer het!', 'Pomarańczowy po stronie skrętu. Wypróbuj!', 'Оранжевый со стороны поворота. Попробуй!'],
    ['Les deux arcs deviennent rouges à ce régime.', 'Bei dieser Drehzahl werden beide Bögen rot.', 'Los dos arcos se ponen rojos a esas revoluciones.', 'A questo regime i due archi diventano rossi.', 'Os dois arcos ficam vermelhos a esta rotação.', 'Bij dit toerental worden beide bogen rood.', 'Przy tych obrotach oba łuki są czerwone.', 'На этих оборотах обе дуги красные.'],
    ['Arc de droite bleu tant que l\'huile est froide.', 'Rechter Bogen bleibt blau, solange das Öl kalt ist.', 'Arco derecho azul mientras el aceite está frío.', 'Arco destro blu finché l\'olio è freddo.', 'Arco direito azul enquanto o óleo está frio.', 'Rechterboog blauw zolang de olie koud is.', 'Prawy łuk niebieski, dopóki olej jest zimny.', 'Правая дуга синяя, пока масло холодное.'],
    ['Un appui court sur BC change la page de droite.', 'Kurz auf BC drücken wechselt die rechte Seite.', 'Una pulsación corta de BC cambia la página derecha.', 'Una pressione breve di BC cambia la pagina destra.', 'Um toque curto em BC muda a página direita.', 'Kort op BC drukken wisselt de rechterpagina.', 'Krótkie naciśnięcie BC zmienia prawą stronę.', 'Короткое нажатие BC меняет страницу справа.'],
    ['Garé, garde BC appuyé 2 s : palette suivante.', 'Im Stand BC 2 s halten: nächste Vorlage.', 'Aparcado, mantén BC 2 s: siguientes colores.', 'Da fermo, tieni BC 2 s: colori successivi.', 'Parado, mantém BC 2 s: cores seguintes.', 'Stilstaand BC 2 s vasthouden: volgende kleuren.', 'Na postoju przytrzymaj BC 2 s: następne kolory.', 'На стоянке держи BC 2 с: следующие цвета.'],
    ['En pause', 'Pausiert', 'En pausa', 'In pausa', 'Em pausa', 'Gepauzeerd', 'Wstrzymane', 'Пауза'],
    ['Les réglages reviennent à l\'arrêt.', 'Die Einstellungen sind im Stand wieder da.', 'Los ajustes vuelven al parar.', 'Le impostazioni tornano da fermo.', 'Os ajustes voltam quando parares.', 'De instellingen komen terug als je stilstaat.', 'Ustawienia wrócą po zatrzymaniu.', 'Настройки вернутся после остановки.'],
    ['Vitesse inconnue : rien ne change par prudence.', 'Tempo unbekannt: Zur Sicherheit ändert sich nichts.', 'Velocidad desconocida: por seguridad no cambia nada.', 'Velocità sconosciuta: per sicurezza non cambia nulla.', 'Velocidade desconhecida: por segurança nada muda.', 'Snelheid onbekend: voor de zekerheid verandert er niets.', 'Prędkość nieznana: dla bezpieczeństwa nic się nie zmienia.', 'Скорость неизвестна: для безопасности ничего не меняется.'],
    // choix du compteur
    ['Quel compteur as-tu ?', 'Welchen Tacho hast du?', '¿Qué cuadro tienes?', 'Che quadro hai?', 'Que painel tens?', 'Welke teller heb je?', 'Jakie masz zegary?', 'Какие у тебя приборы?'],
    ['Regarde le dernier chiffre, tout en haut de l\'arc de gauche.', 'Schau auf die letzte Zahl ganz oben am linken Bogen.', 'Mira el último número, arriba del todo en el arco izquierdo.', 'Guarda l\'ultimo numero, in cima all\'arco sinistro.', 'Vê o último número, no topo do arco esquerdo.', 'Kijk naar het laatste getal, bovenaan de linkerboog.', 'Spójrz na ostatnią liczbę, na samej górze lewego łuku.', 'Посмотри на последнее число, в самом верху левой дуги.'],
    ['Regarde le dernier chiffre, tout en haut de l\'arc de droite.', 'Schau auf die letzte Zahl ganz oben am rechten Bogen.', 'Mira el último número, arriba del todo en el arco derecho.', 'Guarda l\'ultimo numero, in cima all\'arco destro.', 'Vê o último número, no topo do arco direito.', 'Kijk naar het laatste getal, bovenaan de rechterboog.', 'Spójrz na ostatnią liczbę, na samej górze prawego łuku.', 'Посмотри на последнее число, в самом верху правой дуги.'],
    ['Style M ou Alpina', 'M- oder Alpina-Stil', 'Estilo M o Alpina', 'Stile M o Alpina', 'Estilo M ou Alpina', 'M- of Alpina-stijl', 'Styl M lub Alpina', 'Стиль M или Alpina'],
    ['F40 de série, à vérifier', 'F40 Serie, noch zu prüfen', 'F40 de serie, por comprobar', 'F40 di serie, da verificare', 'F40 de série, por verificar', 'Standaard F40, nog te controleren', 'Seryjne F40, do sprawdzenia', 'Штатный F40, ещё не проверен'],
    ['À choisir', 'Noch wählen', 'Por elegir', 'Da scegliere', 'Por escolher', 'Nog kiezen', 'Do wyboru', 'Не выбрано'],
    // cote gauche et page de droite
    ['Fond à gauche', 'Hintergrund links', 'Fondo a la izquierda', 'Sfondo a sinistra', 'Fundo à esquerda', 'Achtergrond links', 'Tło z lewej', 'Фон слева'],
    ['Sans fond', 'Schlicht', 'Sin fondo', 'Senza sfondo', 'Sem fundo', 'Effen', 'Bez tła', 'Без фона'],
    ['Ma couleur', 'Meine Farbe', 'Mi color', 'Il mio colore', 'A minha cor', 'Mijn kleur', 'Mój kolor', 'Мой цвет'],
    ['Rien', 'Nichts', 'Nada', 'Niente', 'Nada', 'Niets', 'Nic', 'Ничего'],
    ['Route', 'Straße', 'Carretera', 'Strada', 'Estrada', 'Weg', 'Droga', 'Дорога'],
    ['Trajet', 'Fahrt', 'Trayecto', 'Tragitto', 'Viagem', 'Rit', 'Trasa', 'Поездка'],
    ['Souplesse', 'Sanftheit', 'Suavidad', 'Fluidità', 'Suavidade', 'Soepelheid', 'Płynność', 'Плавность'],
    ['Horloge', 'Uhr', 'Reloj', 'Orologio', 'Relógio', 'Klok', 'Zegar', 'Часы'],
    ['Couple', 'Drehmoment', 'Par', 'Coppia', 'Binário', 'Koppel', 'Moment', 'Момент'],
    ['Musique', 'Musik', 'Música', 'Musica', 'Música', 'Muziek', 'Muzyka', 'Музыка'],
    ['Huile', 'Öl', 'Aceite', 'Olio', 'Óleo', 'Olie', 'Olej', 'Масло'],
    ['Températures', 'Temperaturen', 'Temperaturas', 'Temperature', 'Temperaturas', 'Temperaturen', 'Temperatury', 'Температуры'],
    ['Pneus', 'Reifen', 'Neumáticos', 'Pneumatici', 'Pneus', 'Banden', 'Opony', 'Шины'],
    ['Mode', 'Modus', 'Modo', 'Modalità', 'Modo', 'Modus', 'Tryb', 'Режим'],
    // centre
    ['BMW d\'origine', 'BMW Original', 'BMW original', 'BMW originale', 'BMW original', 'Originele BMW', 'Oryginalne BMW', 'Штатный BMW'],
    ['Carte seule', 'Nur Karte', 'Solo mapa', 'Solo mappa', 'Só o mapa', 'Alleen kaart', 'Sama mapa', 'Только карта'],
    ['Carte + virages', 'Karte + Abbiegen', 'Mapa + giros', 'Mappa + svolte', 'Mapa + direções', 'Kaart + afslagen', 'Mapa + skręty', 'Карта + повороты'],
    ['Tel quel', 'Unverändert', 'Sin cambios', 'Invariato', 'Sem alterar', 'Ongewijzigd', 'Bez zmian', 'Без изменений'],
    ['Virage', 'Abbiegen', 'Giro', 'Svolta', 'Direção', 'Afslag', 'Skręt', 'Поворот'],
    ['Il faut Maps on cluster, dans le Store.', 'Benötigt Maps on cluster aus dem Store.', 'Necesita Maps on cluster, de la Store.', 'Serve Maps on cluster, dallo Store.', 'Precisa do Maps on cluster, na Store.', 'Vereist Maps on cluster uit de Store.', 'Wymaga Maps on cluster ze Store.', 'Нужен Maps on cluster из Store.'],
    ['Une autre appli garde la commande de la carte.', 'Eine andere App steuert gerade die Karte.', 'Otra app controla el mapa.', 'Un\'altra app controlla la mappa.', 'Outra app controla o mapa.', 'Een andere app bestuurt de kaart.', 'Inna aplikacja steruje mapą.', 'Картой управляет другое приложение.'],
    ['La voiture refuse l\'accès à la carte.', 'Das Auto verweigert den Zugriff auf die Karte.', 'El coche no permite acceder al mapa.', 'L\'auto rifiuta l\'accesso alla mappa.', 'O carro recusa o acesso ao mapa.', 'De auto weigert toegang tot de kaart.', 'Samochód odmawia dostępu do mapy.', 'Машина не даёт доступ к карте.'],
    ['L\'outil de la carte ne répond pas.', 'Das Karten-Tool antwortet nicht.', 'La herramienta del mapa no responde.', 'Lo strumento della mappa non risponde.', 'A ferramenta do mapa não responde.', 'De kaarttool reageert niet.', 'Narzędzie mapy nie odpowiada.', 'Инструмент карты не отвечает.'],
    ['ARCANA ne change rien tant que tu ne choisis pas.', 'ARCANA ändert nichts, bis du etwas wählst.', 'ARCANA no cambia nada hasta que elijas.', 'ARCANA non cambia nulla finché non scegli.', 'O ARCANA não muda nada até escolheres.', 'ARCANA verandert niets tot je kiest.', 'ARCANA nic nie zmienia, dopóki nie wybierzesz.', 'ARCANA ничего не меняет, пока ты не выберешь.'],
    ['Envoi à l\'outil de la carte…', 'Anfrage an das Karten-Tool…', 'Enviando a la herramienta del mapa…', 'Invio allo strumento della mappa…', 'A enviar à ferramenta do mapa…', 'Verzenden naar de kaarttool…', 'Wysyłanie do narzędzia mapy…', 'Отправка инструменту карты…'],
    ['La carte du téléphone est cachée.', 'Die Karte des Handys ist ausgeblendet.', 'El mapa del móvil está oculto.', 'La mappa del telefono è nascosta.', 'O mapa do telemóvel está oculto.', 'De kaart van de telefoon is verborgen.', 'Mapa z telefonu jest ukryta.', 'Карта с телефона скрыта.'],
    ['La carte du téléphone, sans message.', 'Die Karte des Handys, ohne Meldungen.', 'El mapa del móvil, sin mensajes.', 'La mappa del telefono, senza messaggi.', 'O mapa do telemóvel, sem mensagens.', 'De kaart van de telefoon, zonder meldingen.', 'Mapa z telefonu, bez komunikatów.', 'Карта с телефона, без сообщений.'],
    ['Les virages sont dessinés par l\'appli du téléphone.', 'Die Handy-App zeigt das Abbiegen selbst an.', 'La app del móvil dibuja los giros.', 'Le svolte sono disegnate dall\'app del telefono.', 'As direções são desenhadas pela app do telemóvel.', 'De telefoonapp tekent zelf de afslagen.', 'Skręty rysuje aplikacja w telefonie.', 'Повороты рисует приложение телефона.'],
    ['Virages de l\'outil : pas avec Waze en CarPlay.', 'Abbiegen vom Karten-Tool: nicht mit Waze in CarPlay.', 'Giros de la herramienta: no con Waze en CarPlay.', 'Svolte dello strumento: non con Waze in CarPlay.', 'Direções da ferramenta: não com o Waze no CarPlay.', 'Afslagen van de tool: niet met Waze in CarPlay.', 'Skręty z narzędzia: nie z Waze w CarPlay.', 'Повороты инструмента: не с Waze в CarPlay.'],
    // messages
    ['Couleurs par mode coupées.', 'Farben je Modus sind jetzt aus.', 'Colores por modo desactivados.', 'Colori per modalità disattivati.', 'Cores por modo desligadas.', 'Kleur per modus staat nu uit.', 'Kolory trybów są wyłączone.', 'Цвета по режимам выключены.'],
    ['BC : palette bloquée en roulant.', 'BC: Während der Fahrt gesperrt.', 'BC: colores bloqueados en marcha.', 'BC: colori bloccati in marcia.', 'BC: cores bloqueadas em andamento.', 'BC: kleuren vergrendeld tijdens het rijden.', 'BC: kolory zablokowane podczas jazdy.', 'BC: цвета заблокированы на ходу.'],
    ['Réglages bloqués en roulant.', 'Einstellungen sind während der Fahrt gesperrt.', 'Ajustes bloqueados en marcha.', 'Impostazioni bloccate in marcia.', 'Ajustes bloqueados em andamento.', 'Instellingen vergrendeld tijdens het rijden.', 'Ustawienia zablokowane podczas jazdy.', 'Настройки заблокированы на ходу.'],
    ['Compteur indisponible : affichage d\'origine.', 'Tacho nicht verfügbar: Originalanzeige.', 'Cuadro no disponible: vista original.', 'Quadro non disponibile: vista originale.', 'Painel indisponível: vista original.', 'Teller niet beschikbaar: originele weergave.', 'Zegary niedostępne: widok oryginalny.', 'Приборы недоступны: штатный вид.'],
    ['Bande recentrée.', 'Band zentriert.', 'Banda centrada.', 'Fascia ricentrata.', 'Faixa centrada.', 'Band gecentreerd.', 'Pasek wyśrodkowany.', 'Полоса по центру.'],
    ['Compteur d\'origine.', 'Originaler Tacho.', 'Cuadro original.', 'Quadro originale.', 'Painel original.', 'Originele teller.', 'Oryginalne zegary.', 'Штатные приборы.'],
    ['Compteur choisi. Vérifie que la bande suit les arcs.', 'Tacho gewählt. Prüfe, ob das Band den Bögen folgt.', 'Cuadro elegido. Comprueba que la banda sigue los arcos.', 'Quadro scelto. Controlla che la fascia segua gli archi.', 'Painel escolhido. Confirma que a faixa segue os arcos.', 'Teller gekozen. Kijk of de band de bogen volgt.', 'Zegary wybrane. Sprawdź, czy pasek biegnie po łukach.', 'Приборы выбраны. Проверь, что полоса идёт по дугам.'],
    // couleurs
    ['Rouge', 'Rot', 'Rojo', 'Rosso', 'Vermelho', 'Rood', 'Czerwony', 'Красный'],
    ['Corail', 'Koralle', 'Coral', 'Corallo', 'Coral', 'Koraal', 'Koralowy', 'Коралл'],
    ['Orange', 'Orange', 'Naranja', 'Arancione', 'Laranja', 'Oranje', 'Pomarańcz', 'Оранжевый'],
    ['Ambre', 'Bernstein', 'Ámbar', 'Ambra', 'Âmbar', 'Amber', 'Bursztyn', 'Янтарь'],
    ['Jaune', 'Gelb', 'Amarillo', 'Giallo', 'Amarelo', 'Geel', 'Żółty', 'Жёлтый'],
    ['Citron', 'Zitrone', 'Limón', 'Limone', 'Limão', 'Citroen', 'Cytryna', 'Лимон'],
    ['Anis', 'Limette', 'Lima', 'Lime', 'Lima', 'Limoen', 'Limonka', 'Лайм'],
    ['Vert', 'Grün', 'Verde', 'Verde', 'Verde', 'Groen', 'Zielony', 'Зелёный'],
    ['Émeraude', 'Smaragd', 'Esmeralda', 'Smeraldo', 'Esmeralda', 'Smaragd', 'Szmaragd', 'Изумруд'],
    ['Menthe', 'Minze', 'Menta', 'Menta', 'Menta', 'Munt', 'Mięta', 'Мята'],
    ['Turquoise', 'Türkis', 'Turquesa', 'Turchese', 'Turquesa', 'Turkoois', 'Turkus', 'Бирюза'],
    ['Cyan', 'Cyan', 'Cian', 'Ciano', 'Ciano', 'Cyaan', 'Cyjan', 'Циан'],
    ['Ciel', 'Himmel', 'Cielo', 'Cielo', 'Céu', 'Hemel', 'Niebo', 'Небо'],
    ['Azur', 'Azur', 'Azur', 'Azzurro', 'Azul-celeste', 'Azuur', 'Lazur', 'Лазурь'],
    ['Bleu', 'Blau', 'Azul', 'Blu', 'Azul', 'Blauw', 'Niebieski', 'Синий'],
    ['Nuit', 'Nacht', 'Noche', 'Notte', 'Noite', 'Nacht', 'Noc', 'Ночь'],
    ['Indigo', 'Indigo', 'Índigo', 'Indaco', 'Índigo', 'Indigo', 'Indygo', 'Индиго'],
    ['Violet', 'Violett', 'Violeta', 'Viola', 'Violeta', 'Violet', 'Fiolet', 'Фиолет'],
    ['Pourpre', 'Purpur', 'Púrpura', 'Porpora', 'Púrpura', 'Purper', 'Purpura', 'Пурпур'],
    ['Magenta', 'Magenta', 'Magenta', 'Magenta', 'Magenta', 'Magenta', 'Magenta', 'Маджента'],
    ['Fuchsia', 'Fuchsia', 'Fucsia', 'Fucsia', 'Fúcsia', 'Fuchsia', 'Fuksja', 'Фуксия'],
    ['Rose', 'Rosa', 'Rosa', 'Rosa', 'Rosa', 'Roze', 'Róż', 'Розовый'],
    ['Framboise', 'Himbeere', 'Frambuesa', 'Lampone', 'Framboesa', 'Framboos', 'Malina', 'Малина'],
    ['Blanc chaud', 'Warmweiß', 'Blanco cálido', 'Bianco caldo', 'Branco quente', 'Warm wit', 'Ciepła biel', 'Тёплый белый'],
    // pages du compteur
    ['Huile / boost', 'Öl / Boost', 'Aceite / boost', 'Olio / boost', 'Óleo / boost', 'Olie / boost', 'Olej / boost', 'Масло / буст'],
    ['Mode conduite', 'Fahrmodus', 'Modo de conducción', 'Modalità di guida', 'Modo de condução', 'Rijmodus', 'Tryb jazdy', 'Режим езды'],
    ['Palette', 'Vorlage', 'Colores', 'Colori', 'Cores', 'Kleuren', 'Kolory', 'Цвета'],
    ['HUILE', 'ÖL', 'ACEITE', 'OLIO', 'ÓLEO', 'OLIE', 'OLEJ', 'МАСЛО'],
    ['EAU', 'WASSER', 'AGUA', 'ACQUA', 'ÁGUA', 'WATER', 'WODA', 'ВОДА'],
    ['EXTÉRIEUR', 'AUSSEN', 'EXTERIOR', 'ESTERNO', 'EXTERIOR', 'BUITEN', 'ZEWN.', 'СНАРУЖИ'],
    ['BOOST', 'BOOST', 'BOOST', 'BOOST', 'BOOST', 'BOOST', 'BOOST', 'БУСТ'],
    ['Aucun titre', 'Kein Titel', 'Sin canción', 'Nessun brano', 'Sem música', 'Geen nummer', 'Brak utworu', 'Нет трека'],
    ['Titre en cours', 'Läuft gerade', 'Sonando ahora', 'In riproduzione', 'A tocar agora', 'Speelt nu', 'Teraz gra', 'Сейчас играет'],
    ['Aucune mesure reçue', 'Noch kein Messwert', 'Sin medición aún', 'Nessuna misura', 'Sem medição', 'Nog geen meting', 'Brak pomiaru', 'Пока нет данных'],
    ['signal accélération en attente', 'warte auf das Auto', 'esperando al coche', 'in attesa dell\'auto', 'à espera do carro', 'wachten op de auto', 'czekam na samochód', 'жду данные машины'],
    ['boost en attente du signal', 'warte auf das Auto', 'esperando al coche', 'in attesa dell\'auto', 'à espera do carro', 'wachten op de auto', 'czekam na samochód', 'жду данные машины'],
    ['Aucune pression reçue', 'Noch kein Druck', 'Sin presión aún', 'Nessuna pressione', 'Sem pressão', 'Nog geen druk', 'Brak ciśnienia', 'Пока нет давления'],
    ['signal TPMS en attente', 'warte auf das Auto', 'esperando al coche', 'in attesa dell\'auto', 'à espera do carro', 'wachten op de auto', 'czekam na samochód', 'жду данные машины'],
    ['le voyant BMW veille toujours', 'die BMW-Warnung bleibt aktiv', 'el aviso de BMW sigue activo', 'la spia BMW resta attiva', 'o aviso da BMW continua ativo', 'de BMW-melding blijft actief', 'kontrolka BMW nadal działa', 'сигнал BMW всё ещё работает'],
    ['mode en attente du signal', 'warte auf das Auto', 'esperando al coche', 'in attesa dell\'auto', 'à espera do carro', 'wachten op de auto', 'czekam na samochód', 'жду данные машины'],
    ['suivante : bouton BC 2 s, garé', 'weiter: BC 2 s halten, geparkt', 'siguiente: BC 2 s, aparcado', 'prossima: BC 2 s, da fermo', 'seguinte: BC 2 s, parado', 'volgende: BC 2 s, stilstaand', 'następna: BC 2 s, na postoju', 'дальше: BC 2 с, на стоянке'],
    ['aucune ligne en vue', 'keine Linie in Sicht', 'sin líneas a la vista', 'nessuna linea in vista', 'sem linhas à vista', 'geen lijnen in zicht', 'brak linii', 'линий не видно'],
    ['distance', 'Strecke', 'distancia', 'distanza', 'distância', 'afstand', 'dystans', 'путь'],
    ['moyenne', 'Schnitt', 'media', 'media', 'média', 'gemiddeld', 'średnia', 'средняя'],
    ['souplesse', 'Sanftheit', 'suavidad', 'fluidità', 'suavidade', 'soepelheid', 'płynność', 'плавность'],
    // page « Ton avis »
    ['Ça marche dans ta voiture ?', 'Läuft es in deinem Auto?', '¿Funciona en tu coche?', 'Funziona nella tua auto?', 'Funciona no teu carro?', 'Werkt het in jouw auto?', 'Działa w twoim aucie?', 'Работает в твоей машине?'],
    ['Scanne ce code avec ton téléphone.', 'Scanne diesen Code mit deinem Handy.', 'Escanea este código con tu móvil.', 'Scansiona questo codice con il telefono.', 'Lê este código com o telemóvel.', 'Scan deze code met je telefoon.', 'Zeskanuj ten kod telefonem.', 'Отсканируй этот код телефоном.'],
    ['Un formulaire GitHub s\'ouvre, version et compteur déjà remplis. Dis ce qui marche et ce qui cloche.', 'Ein GitHub-Formular öffnet sich, Version und Tacho sind schon ausgefüllt. Schreib, was geht und was nicht.', 'Se abre un formulario de GitHub con la versión y el cuadro ya rellenos. Cuenta qué funciona y qué no.', 'Si apre un modulo GitHub, con versione e quadro già compilati. Scrivi cosa funziona e cosa no.', 'Abre-se um formulário do GitHub com a versão e o painel já preenchidos. Diz o que funciona e o que não.', 'Er opent een GitHub-formulier waarin versie en teller al zijn ingevuld. Schrijf wat werkt en wat niet.', 'Otworzy się formularz GitHub z wpisaną wersją i zegarami. Napisz, co działa, a co nie.', 'Откроется форма GitHub, версия и приборы уже указаны. Напиши, что работает, а что нет.'],
    ['La voiture n\'envoie rien. Pas de VIN, et cache le nom de ta rue si tu ajoutes une photo.', 'Das Auto sendet nichts. Bitte keine VIN, und verdecke deinen Straßennamen, wenn du ein Foto anhängst.', 'El coche no envía nada. No pongas el VIN y tapa el nombre de tu calle si añades una foto.', 'L\'auto non invia nulla. Niente VIN, e copri il nome della via se aggiungi una foto.', 'O carro não envia nada. Não ponhas o VIN e tapa o nome da rua se juntares uma foto.', 'De auto verstuurt niets. Geen VIN, en verberg je straatnaam als je een foto toevoegt.', 'Samochód niczego nie wysyła. Bez VIN, a na zdjęciu zakryj nazwę ulicy.', 'Машина ничего не отправляет. Не пиши VIN и закрой название улицы на фото.']
];

/* Textes a trou : $1 repris tel quel, ~1 traduit a son tour. */
const TROUS = {
    'compteur': ['Tacho $1', 'Cuadro $1', 'Quadro $1', 'Painel $1', 'Teller $1', 'Zegary $1', 'Приборы $1'],
    'jusqua': ['Bis $1', 'Hasta $1', 'Fino a $1', 'Até $1', 'Tot $1', 'Do $1', 'До $1'],
    'choisi': ['Tacho $1 gewählt. Prüfe, ob das Band den Bögen folgt.', 'Cuadro $1 elegido. Comprueba que la banda sigue los arcos.', 'Quadro $1 scelto. Controlla che la fascia segua gli archi.', 'Painel $1 escolhido. Confirma que a faixa segue os arcos.', 'Teller $1 gekozen. Kijk of de band de bogen volgt.', 'Zegary $1 wybrane. Sprawdź, czy pasek biegnie po łukach.', 'Приборы $1 выбраны. Проверь, что полоса идёт по дугам.'],
    'favori': ['Favorit $1', 'Favorito $1', 'Preferito $1', 'Favorito $1', 'Favoriet $1', 'Ulubiony $1', 'Избранное $1'],
    'enregistre': ['Favorit $1 gespeichert.', 'Favorito $1 guardado.', 'Preferito $1 salvato.', 'Favorito $1 guardado.', 'Favoriet $1 opgeslagen.', 'Ulubiony $1 zapisany.', 'Избранное $1 сохранено.'],
    'mode': ['Nach Fahrmodus: $1', 'Según el modo: $1', 'Secondo la modalità: $1', 'Segundo o modo: $1', 'Volgens rijmodus: $1', 'Według trybu: $1', 'По режиму езды: $1'],
    'palette': ['Vorlage ~1', 'Colores ~1', 'Colori ~1', 'Cores ~1', 'Kleuren ~1', 'Kolory ~1', 'Цвета ~1'],
    'fondu': ['~1 > ~2', '~1 > ~2', '~1 > ~2', '~1 > ~2', '~1 > ~2', '~1 > ~2', '~1 > ~2']
};

const MOTS = {}, MODELES = {};
CODES.forEach((code, i) => {
    MOTS[code] = {}; MODELES[code] = {};
    TABLE.forEach(l => { MOTS[code][l[0]] = l[i + 1]; });
    Object.keys(TROUS).forEach(k => { MODELES[code][k] = TROUS[k][i]; });
});
module.exports = { CODES, TABLE, TROUS, MOTS, MODELES };
