// Imago — lingua dell'interfaccia. Caricato per primo: T() serve già mentre gli altri script si caricano.
// La lingua segue quella del telefono e si cambia in Impostazioni (il cambio ricarica l'interfaccia).
// Le traduzioni sono di Claude, non riviste da madrelingua.
'use strict';

var LINGUE = [['it', 'Italiano'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch']];
var LINGUA = (function () {
  var s = window.IMAGO_LINGUA || localStorage.getItem('imago.lingua'), d = (navigator.language || 'en').slice(0, 2).toLowerCase();
  function c(x) { return LINGUE.some(function (l) { return l[0] === x; }); }
  return c(s) ? s : c(d) ? d : 'en';
})();
var LOCALE = { it: 'it-IT', en: 'en-GB', es: 'es-ES', fr: 'fr-FR', de: 'de-DE' }[LINGUA];
document.documentElement.lang = LINGUA;

/* italiano|inglese|spagnolo|francese|tedesco */
var TESTI = `
adesso|now|ahora|maintenant|jetzt
{n} min fa|{n} min ago|hace {n} min|il y a {n} min|vor {n} Min.
oggi|today|hoy|aujourd'hui|heute
ieri|yesterday|ayer|hier|gestern
Annulla|Cancel|Cancelar|Annuler|Abbrechen
Impostazioni|Settings|Ajustes|Réglages|Einstellungen
Scansiona|Scan|Escanear|Scanner|Scannen
Nuovo|New|Nuevo|Nouveau|Neu
Scansione continua|Continuous scan|Escaneo continuo|Scan continu|Serienscan
Da immagine|From image|Desde imagen|Depuis une image|Aus Bild
Recenti|Recent|Recientes|Récents|Zuletzt
Tutti|All|Todos|Tous|Alle
Creato|Created|Creado|Créé|Erstellt
Cercato|Searched|Buscado|Recherché|Gesucht
Lotto|Batch|Lote|Lot|Charge
Consenti l'uso della fotocamera per scansionare i codici|Allow camera access to scan codes|Permite el uso de la cámara para escanear códigos|Autorisez l'appareil photo pour scanner les codes|Kamerazugriff erlauben, um Codes zu scannen
Impossibile accedere alla fotocamera|Can't access the camera|No se puede acceder a la cámara|Impossible d'accéder à l'appareil photo|Kein Zugriff auf die Kamera
Nessun codice a barre trovato|No barcode found|No se encontró ningún código|Aucun code-barres trouvé|Kein Barcode gefunden
Lettura non riuscita|Reading failed|Lectura fallida|Échec de la lecture|Lesen fehlgeschlagen
Indietro|Back|Atrás|Retour|Zurück
{n} codici|{n} codes|{n} códigos|{n} codes|{n} Codes
Copia|Copy|Copiar|Copier|Kopieren
Esporta|Export|Exportar|Exporter|Exportieren
Dati|Data|Datos|Données|Daten
Scaduto|Expired|Caducado|Périmé|Abgelaufen
Preferito|Favourite|Favorito|Favori|Favorit
Altro|More|Más|Plus|Mehr
Contenuto|Content|Contenido|Contenu|Inhalt
Condividi|Share|Compartir|Partager|Teilen
Farmaco|Medicine|Medicamento|Médicament|Arzneimittel
Italia|Italy|Italia|Italie|Italien
Elenco dei farmaci|Medicines list|Lista de medicamentos|Liste des médicaments|Arzneimittelliste
Scarica|Download|Descargar|Télécharger|Herunterladen
Codice AIC non presente nell'elenco AIFA|AIC code not in the AIFA list|Código AIC no presente en la lista de AIFA|Code AIC absent de la liste AIFA|AIC-Code nicht in der AIFA-Liste
Copiato negli appunti|Copied to clipboard|Copiado al portapapeles|Copié dans le presse-papiers|In die Zwischenablage kopiert
Prodotto non trovato|Product not found|Producto no encontrado|Produit introuvable|Produkt nicht gefunden
Cerca nel web|Search the web|Buscar en la web|Chercher sur le web|Im Web suchen
Nessuna connessione a Internet|No internet connection|Sin conexión a Internet|Pas de connexion Internet|Keine Internetverbindung
Ricerca su Open Library…|Searching Open Library…|Buscando en Open Library…|Recherche sur Open Library…|Suche in Open Library…
Non trovato|Not found|No encontrado|Introuvable|Nicht gefunden
Condividi il testo|Share text|Compartir el texto|Partager le texte|Text teilen
Crea un codice uguale|Create the same code|Crear el mismo código|Créer le même code|Gleichen Code erstellen
Non ignorare più questo codice|Stop ignoring this code|Dejar de ignorar este código|Ne plus ignorer ce code|Code nicht mehr ignorieren
Ignora questo codice nelle scansioni|Ignore this code when scanning|Ignorar este código al escanear|Ignorer ce code lors des scans|Code beim Scannen ignorieren
Rimuovi scansione|Remove scan|Eliminar escaneo|Supprimer le scan|Scan entfernen
Codice non più ignorato|Code no longer ignored|El código ya no se ignora|Code n'est plus ignoré|Code wird nicht mehr ignoriert
Codice ignorato nelle scansioni|Code ignored when scanning|Código ignorado al escanear|Code ignoré lors des scans|Code wird beim Scannen ignoriert
Scansione rimossa|Scan removed|Escaneo eliminado|Scan supprimé|Scan entfernt
Formato|Format|Formato|Format|Format
Livello correzione errori|Error correction level|Nivel de corrección de errores|Niveau de correction d'erreurs|Fehlerkorrektur
Basso ~7%|Low ~7%|Bajo ~7%|Faible ~7%|Niedrig ~7%
Medio ~15%|Medium ~15%|Medio ~15%|Moyen ~15%|Mittel ~15%
Quartile ~25%|Quartile ~25%|Cuartil ~25%|Quartile ~25%|Quartil ~25%
Alto ~30%|High ~30%|Alto ~30%|Élevé ~30%|Hoch ~30%
Crea|Create|Crear|Créer|Erstellen
Salva|Save|Guardar|Enregistrer|Speichern
Colore|Colour|Color|Couleur|Farbe
Sfondo|Background|Fondo|Fond|Hintergrund
Verifica…|Checking…|Comprobando…|Vérification…|Prüfe…
Leggibile|Readable|Legible|Lisible|Lesbar
Contrasto basso|Low contrast|Contraste bajo|Contraste faible|Geringer Kontrast
verifica non disponibile|check not available|comprobación no disponible|vérification indisponible|Prüfung nicht verfügbar
Non leggibile|Not readable|No legible|Illisible|Nicht lesbar
contrasto basso|low contrast|contraste bajo|contraste faible|geringer Kontrast
Leggi un altro tag|Read another tag|Leer otra etiqueta|Lire un autre tag|Anderen Tag lesen
Questo telefono non ha l'NFC|This phone has no NFC|Este teléfono no tiene NFC|Ce téléphone n'a pas de NFC|Dieses Telefon hat kein NFC
NFC disattivato|NFC is off|NFC desactivado|NFC désactivé|NFC ist aus
Attiva NFC|Turn on NFC|Activar NFC|Activer le NFC|NFC einschalten
Avvicina un tag|Hold a tag near the phone|Acerca una etiqueta|Approchez un tag|Tag an das Telefon halten
Scrivi|Write|Escribir|Écrire|Schreiben
Home Assistant|Home Assistant|Home Assistant|Home Assistant|Home Assistant
Tag di prova|Test tag|Etiqueta de prueba|Tag de test|Testtag
Copia tag|Copy tag|Copiar etiqueta|Copier le tag|Tag kopieren
Cancella|Erase|Borrar|Effacer|Löschen
Blocca|Lock|Bloquear|Verrouiller|Sperren
Leggi i settori|Read sectors|Leer sectores|Lire les secteurs|Sektoren lesen
Settori letti: {a} di {b}|Sectors read: {a} of {b}|Sectores leídos: {a} de {b}|Secteurs lus : {a} sur {b}|Gelesene Sektoren: {a} von {b}
Settore|Sector|Sector|Secteur|Sektor
chiave sconosciuta|unknown key|clave desconocida|clé inconnue|unbekannter Schlüssel
chiave|key|clave|clé|Schlüssel
Chiavi aggiunte|Added keys|Claves añadidas|Clés ajoutées|Hinzugefügte Schlüssel
Aggiungi e rileggi|Add and read again|Añadir y volver a leer|Ajouter et relire|Hinzufügen und neu lesen
Carta contactless|Contactless card|Tarjeta sin contacto|Carte sans contact|Kontaktlose Karte
Scrivibile|Writable|Escribible|Inscriptible|Beschreibbar
Sola lettura|Read-only|Solo lectura|Lecture seule|Schreibgeschützt
Da formattare|Needs formatting|Sin formatear|À formater|Unformatiert
Non NDEF|Not NDEF|No NDEF|Non NDEF|Kein NDEF
Tag NFC|NFC tag|Etiqueta NFC|Tag NFC|NFC-Tag
Carta|Card|Tarjeta|Carte|Karte
Tag|Tag|Etiqueta|Tag|Tag
Carta di pagamento o documento: i dati non vengono letti|Payment card or ID document: its data is not read|Tarjeta de pago o documento: sus datos no se leen|Carte de paiement ou document : les données ne sont pas lues|Zahlungskarte oder Ausweis: Daten werden nicht gelesen
Vuoto|Empty|Vacío|Vide|Leer
Record vuoto|Empty record|Registro vacío|Enregistrement vide|Leerer Eintrag
Link|Link|Enlace|Lien|Link
Testo|Text|Texto|Texte|Text
Wi-Fi|Wi-Fi|Wi-Fi|Wi-Fi|WLAN
Contatto|Contact|Contacto|Contact|Kontakt
Apre l'app|Opens the app|Abre la app|Ouvre l'appli|Öffnet die App
Tipo|Type|Tipo|Type|Typ
Operazione non riuscita|Operation failed|Operación fallida|Échec de l'opération|Vorgang fehlgeschlagen
Scrivi tag|Write tag|Escribir etiqueta|Écrire le tag|Tag schreiben
Rete|Network|Red|Réseau|Netzwerk
Password|Password|Contraseña|Mot de passe|Passwort
Nome e cognome|Full name|Nombre y apellidos|Nom complet|Vor- und Nachname
Telefono|Phone|Teléfono|Téléphone|Telefon
Email|Email|Correo|E-mail|E-Mail
Record copiato|Copied record|Registro copiado|Enregistrement copié|Kopierter Eintrag
Record|Record|Registro|Enregistrement|Eintrag
Togli|Remove|Quitar|Retirer|Entfernen
Scrivi sul tag|Write to tag|Escribir en la etiqueta|Écrire sur le tag|Auf Tag schreiben
Cronologia|History|Historial|Historique|Verlauf
Cerca|Search|Buscar|Rechercher|Suchen
Letti|Scanned|Escaneados|Scannés|Gescannt
Creati|Created|Creados|Créés|Erstellt
Preferiti|Favourites|Favoritos|Favoris|Favoriten
Nessun risultato|No results|Sin resultados|Aucun résultat|Keine Ergebnisse
Copiati negli appunti|Copied to clipboard|Copiados al portapapeles|Copiés dans le presse-papiers|In die Zwischenablage kopiert
Contenuto mancante|Missing content|Falta el contenido|Contenu manquant|Inhalt fehlt
Salvato in|Saved in|Guardado en|Enregistré dans|Gespeichert in
Salvataggio non riuscito|Saving failed|No se pudo guardar|Échec de l'enregistrement|Speichern fehlgeschlagen
Avvicina il badge e tienilo fermo|Hold the badge still against the phone|Acerca la tarjeta y no la muevas|Approchez le badge sans bouger|Badge ruhig an das Telefon halten
Settori letti|Sectors read|Sectores leídos|Secteurs lus|Sektoren gelesen
Chiave non valida: servono 12 caratteri esadecimali|Invalid key: 12 hexadecimal characters needed|Clave no válida: se necesitan 12 caracteres hexadecimales|Clé non valide : 12 caractères hexadécimaux requis|Ungültiger Schlüssel: 12 Hexadezimalzeichen nötig
UID copiato negli appunti|UID copied to clipboard|UID copiado al portapapeles|UID copié dans le presse-papiers|UID in die Zwischenablage kopiert
Vuoi cancellare il contenuto del tag?|Erase the tag's content?|¿Borrar el contenido de la etiqueta?|Effacer le contenu du tag ?|Inhalt des Tags löschen?
Avvicina il tag da cancellare|Hold the tag to erase|Acerca la etiqueta que quieres borrar|Approchez le tag à effacer|Zu löschenden Tag anhalten
Tag cancellato|Tag erased|Etiqueta borrada|Tag effacé|Tag gelöscht
Vuoi bloccare il tag?|Lock the tag?|¿Bloquear la etiqueta?|Verrouiller le tag ?|Tag sperren?
Il blocco non si può annullare: il tag non si potrà più scrivere né cancellare.|Locking can't be undone: the tag can never be written or erased again.|El bloqueo no se puede deshacer: la etiqueta no se podrá volver a escribir ni borrar.|Le verrouillage est définitif : le tag ne pourra plus être écrit ni effacé.|Das Sperren ist endgültig: Der Tag kann nie wieder beschrieben oder gelöscht werden.
Continua|Continue|Continuar|Continuer|Weiter
Bloccare il tag per sempre?|Lock the tag forever?|¿Bloquear la etiqueta para siempre?|Verrouiller le tag pour toujours ?|Tag für immer sperren?
Avvicina il tag da bloccare|Hold the tag to lock|Acerca la etiqueta que quieres bloquear|Approchez le tag à verrouiller|Zu sperrenden Tag anhalten
Tag bloccato|Tag locked|Etiqueta bloqueada|Tag verrouillé|Tag gesperrt
Avvicina il tag|Hold the tag near the phone|Acerca la etiqueta|Approchez le tag|Tag anhalten
Tag scritto|Tag written|Etiqueta escrita|Tag écrit|Tag geschrieben
Esporta CSV|Export CSV|Exportar CSV|Exporter en CSV|Als CSV exportieren
Esporta JSON|Export JSON|Exportar JSON|Exporter en JSON|Als JSON exportieren
Cancella cronologia|Clear history|Borrar historial|Effacer l'historique|Verlauf löschen
Vuoi cancellare tutta la cronologia?|Clear the whole history?|¿Borrar todo el historial?|Effacer tout l'historique ?|Gesamten Verlauf löschen?
I preferiti restano.|Favourites are kept.|Los favoritos se conservan.|Les favoris sont conservés.|Favoriten bleiben erhalten.
Cronologia cancellata|History cleared|Historial borrado|Historique effacé|Verlauf gelöscht
Servizio online (AEMPS)|Online service (AEMPS)|Servicio en línea (AEMPS)|Service en ligne (AEMPS)|Onlinedienst (AEMPS)
Da scaricare|Not downloaded|Sin descargar|À télécharger|Nicht heruntergeladen
Elenco del|List of|Lista del|Liste du|Liste vom
confezioni|packs|presentaciones|présentations|Packungen
farmaci|medicines|medicamentos|médicaments|Arzneimittel
Apri la fotocamera all'avvio|Open the camera on start|Abrir la cámara al iniciar|Ouvrir l'appareil photo au démarrage|Kamera beim Start öffnen
Suono alla lettura|Sound on scan|Sonido al escanear|Son lors du scan|Ton beim Scannen
Vibrazione alla lettura|Vibrate on scan|Vibrar al escanear|Vibration lors du scan|Vibration beim Scannen
Codici ignorati|Ignored codes|Códigos ignorados|Codes ignorés|Ignorierte Codes
Azzera|Reset|Restablecer|Réinitialiser|Zurücksetzen
Cerca i prodotti su Open Food Facts|Look up products on Open Food Facts|Buscar productos en Open Food Facts|Chercher les produits sur Open Food Facts|Produkte in Open Food Facts suchen
I miei allergeni|My allergens|Mis alérgenos|Mes allergènes|Meine Allergene
Farmaci|Medicines|Medicamentos|Médicaments|Arzneimittel
Aggiorna|Update|Actualizar|Mettre à jour|Aktualisieren
Versione|Version|Versión|Version|Version
Codice sorgente · GPL-3.0|Source code · GPL-3.0|Código fuente · GPL-3.0|Code source · GPL-3.0|Quellcode · GPL-3.0
Sostieni Imago su Ko-fi|Support Imago on Ko-fi|Apoya Imago en Ko-fi|Soutenir Imago sur Ko-fi|Imago auf Ko-fi unterstützen
Nuova versione|New version|Nueva versión|Nouvelle version|Neue Version
Aggiorna ora|Update now|Actualizar ahora|Mettre à jour|Jetzt aktualisieren
Tema|Theme|Tema|Thème|Design
Tema scuro|Dark theme|Tema oscuro|Thème sombre|Dunkles Design
Auto|Auto|Auto|Auto|Auto
Aggiornamenti|Updates|Actualizaciones|Mises à jour|Updates
Nessun aggiornamento|No updates|Sin actualizaciones|Aucune mise à jour|Keine Updates
Consenti l'installazione di app|Allow installing apps|Permite instalar apps|Autorisez l'installation d'applis|App-Installation erlauben
Download non riuscito|Download failed|Descarga fallida|Échec du téléchargement|Download fehlgeschlagen
QR Code è un marchio registrato di DENSO WAVE INCORPORATED.|QR Code is a registered trademark of DENSO WAVE INCORPORATED.|QR Code es una marca registrada de DENSO WAVE INCORPORATED.|QR Code est une marque déposée de DENSO WAVE INCORPORATED.|QR Code ist eine eingetragene Marke der DENSO WAVE INCORPORATED.
Elenco dei farmaci aggiornato|Medicines list updated|Lista de medicamentos actualizada|Liste des médicaments mise à jour|Arzneimittelliste aktualisiert
L'elenco dei farmaci è già aggiornato|The medicines list is up to date|La lista de medicamentos ya está actualizada|La liste des médicaments est à jour|Die Arzneimittelliste ist aktuell
Nessun codice ignorato|No ignored codes|Ningún código ignorado|Aucun code ignoré|Keine ignorierten Codes
Cronologia non salvata: memoria del telefono piena?|History not saved: is the phone storage full?|Historial no guardado: ¿memoria del teléfono llena?|Historique non enregistré : mémoire du téléphone pleine ?|Verlauf nicht gespeichert: Telefonspeicher voll?
Vuota|Empty|Vacío|Vide|Leer
Tutto|All|Todo|Tout|Alles
Alimenti|Food|Alimentos|Aliments|Lebensmittel
Cosmetici|Cosmetics|Cosméticos|Cosmétiques|Kosmetik
Animali|Pet food|Animales|Animaux|Tiernahrung
Libri|Books|Libros|Livres|Bücher
Nome, codice a barre o AIC|Name, barcode or medicine code|Nombre, código de barras o código del medicamento|Nom, code-barres ou code du médicament|Name, Barcode oder Arzneimittelcode
Troppe ricerche: riprova tra un minuto|Too many searches: try again in a minute|Demasiadas búsquedas: inténtalo dentro de un minuto|Trop de recherches : réessayez dans une minute|Zu viele Suchen: in einer Minute erneut versuchen
Ricerca non riuscita|Search failed|Búsqueda fallida|Échec de la recherche|Suche fehlgeschlagen
Elenco dei farmaci scaricato|Medicines list downloaded|Lista de medicamentos descargada|Liste des médicaments téléchargée|Arzneimittelliste heruntergeladen
Confezione|Pack|Presentación|Présentation|Packung
Titolare|Holder|Titular|Titulaire|Inhaber
Forma|Form|Forma|Forme|Darreichungsform
Principi attivi|Active substances|Principios activos|Substances actives|Wirkstoffe
Fornitura|Supply|Dispensación|Délivrance|Abgabe
Foglio illustrativo|Package leaflet|Prospecto|Notice|Packungsbeilage
Scheda ufficiale|Official page|Ficha oficial|Fiche officielle|Offizielle Seite
Crea Code 32|Create Code 32|Crear Code 32|Créer un Code 32|Code 32 erstellen
codice|code|código|code|Code
Altre confezioni|Other packs|Otras presentaciones|Autres présentations|Andere Packungen
Confezioni|Packs|Presentaciones|Présentations|Packungen
Prodotto|Product|Producto|Produit|Produkt
Libro|Book|Libro|Livre|Buch
Aggiunto ai preferiti|Added to favourites|Añadido a favoritos|Ajouté aux favoris|Zu Favoriten hinzugefügt
adulti|adults|adultos|adultes|Erwachsene
anziani|elderly|mayores|personnes âgées|Ältere
adolescenti|teenagers|adolescentes|adolescents|Jugendliche
bambini|children|niños|enfants|Kinder
bambini piccoli|toddlers|niños pequeños|jeunes enfants|Kleinkinder
lattanti|infants|lactantes|nourrissons|Säuglinge
Eccellente|Excellent|Excelente|Excellent|Ausgezeichnet
Buono|Good|Bueno|Bon|Gut
Mediocre|Poor|Mediocre|Médiocre|Mäßig
Scarso|Bad|Malo|Mauvais|Schlecht
Senza nome|No name|Sin nombre|Sans nom|Ohne Namen
Contiene|Contains|Contiene|Contient|Enthält
Può contenere tracce di|May contain traces of|Puede contener trazas de|Peut contenir des traces de|Kann Spuren enthalten von
Nutrizione|Nutrition|Nutrición|Nutrition|Nährwerte
Additivi|Additives|Aditivos|Additifs|Zusatzstoffe
sì|yes|sí|oui|ja
no|no|no|non|nein
Valutazione di Imago|Imago rating|Valoración de Imago|Note Imago|Imago-Bewertung
Non trasformato|Unprocessed|Sin procesar|Non transformé|Unverarbeitet
Ingrediente culinario|Culinary ingredient|Ingrediente culinario|Ingrédient culinaire|Küchenzutat
Trasformato|Processed|Procesado|Transformé|Verarbeitet
Ultra-trasformato|Ultra-processed|Ultraprocesado|Ultra-transformé|Hochverarbeitet
Ambiente|Environment|Medio ambiente|Environnement|Umwelt
Energia|Energy|Energía|Énergie|Energie
Grassi|Fat|Grasas|Matières grasses|Fett
di cui saturi|of which saturates|de las cuales saturadas|dont saturés|davon gesättigt
Carboidrati|Carbohydrate|Hidratos de carbono|Glucides|Kohlenhydrate
di cui zuccheri|of which sugars|de los cuales azúcares|dont sucres|davon Zucker
Fibre|Fibre|Fibra|Fibres|Ballaststoffe
Proteine|Protein|Proteínas|Protéines|Eiweiß
Sale|Salt|Sal|Sel|Salz
basso|low|bajo|faible|niedrig
moderato|moderate|moderado|modéré|mittel
elevato|high|alto|élevé|hoch
Valori nutrizionali per 100 g|Nutrition facts per 100 g|Información nutricional por 100 g|Valeurs nutritionnelles pour 100 g|Nährwerte pro 100 g
Rischio elevato|High risk|Riesgo alto|Risque élevé|Hohes Risiko
Rischio moderato|Moderate risk|Riesgo moderado|Risque modéré|Mittleres Risiko
Nessun rischio|No risk|Sin riesgo|Aucun risque|Kein Risiko
Non valutato|Not assessed|No evaluado|Non évalué|Nicht bewertet
Oltre la dose giornaliera accettabile per:|Above the acceptable daily intake for:|Por encima de la ingesta diaria admisible para:|Au-delà de la dose journalière admissible pour :|Über der zulässigen Tagesdosis für:
Valutazione EFSA del|EFSA assessment of|Evaluación de la EFSA de|Évaluation de l'EFSA de|EFSA-Bewertung von
Tra gli additivi segnalati dall'ANSES|Among the additives flagged by ANSES|Entre los aditivos señalados por la ANSES|Parmi les additifs signalés par l'ANSES|Unter den von der ANSES gemeldeten Zusatzstoffen
Non vegano|Not vegan|No vegano|Non végan|Nicht vegan
Allergeni|Allergens|Alérgenos|Allergènes|Allergene
tracce|traces|trazas|traces|Spuren
Biologico|Organic|Ecológico|Bio|Bio
Vegano|Vegan|Vegano|Végan|Vegan
Vegetariano|Vegetarian|Vegetariano|Végétarien|Vegetarisch
Con olio di palma|Contains palm oil|Con aceite de palma|Avec huile de palme|Mit Palmöl
Senza olio di palma|Palm oil free|Sin aceite de palma|Sans huile de palme|Ohne Palmöl
Senza glutine|Gluten free|Sin gluten|Sans gluten|Glutenfrei
Commercio equo|Fair trade|Comercio justo|Commerce équitable|Fairer Handel
Ingredienti|Ingredients|Ingredientes|Ingrédients|Zutaten
Apri|Open|Abrir|Ouvrir|Öffnen
Importo|Amount|Importe|Montant|Betrag
valuta|currency|moneda|devise|Währung
Il dominio termina in anticipo con una barra rovesciata. Il dominio reale è:|The domain ends early with a backslash. The real domain is:|El dominio termina antes con una barra invertida. El dominio real es:|Le domaine se termine plus tôt par une barre oblique inverse. Le vrai domaine est :|Die Domain endet vorzeitig mit einem Backslash. Die echte Domain ist:
Il dominio contiene caratteri internazionali che possono imitare un altro dominio|The domain contains international characters that can imitate another domain|El dominio contiene caracteres internacionales que pueden imitar otro dominio|Le domaine contient des caractères internationaux qui peuvent imiter un autre domaine|Die Domain enthält internationale Zeichen, die eine andere Domain nachahmen können
La connessione non è cifrata|The connection is not encrypted|La conexión no está cifrada|La connexion n'est pas chiffrée|Die Verbindung ist nicht verschlüsselt
Il collegamento punta a un indirizzo IP invece che a un dominio|The link points to an IP address instead of a domain|El enlace apunta a una dirección IP en lugar de a un dominio|Le lien pointe vers une adresse IP au lieu d'un domaine|Der Link zeigt auf eine IP-Adresse statt auf eine Domain
La parte prima della @ non è il dominio. Il dominio reale è:|The part before the @ is not the domain. The real domain is:|La parte antes de la @ no es el dominio. El dominio real es:|La partie avant le @ n'est pas le domaine. Le vrai domaine est :|Der Teil vor dem @ ist nicht die Domain. Die echte Domain ist:
Un servizio di URL brevi nasconde la destinazione reale|A URL shortener hides the real destination|Un acortador de URL oculta el destino real|Un réducteur d'URL cache la vraie destination|Ein URL-Kürzer verbirgt das echte Ziel
Libro (ISBN)|Book (ISBN)|Libro (ISBN)|Livre (ISBN)|Buch (ISBN)
Cifra di controllo non valida|Invalid check digit|Dígito de control no válido|Chiffre de contrôle non valide|Ungültige Prüfziffer
Cerca libro|Look up book|Buscar libro|Chercher le livre|Buch suchen
Cerca prodotto|Look up product|Buscar producto|Chercher le produit|Produkt suchen
Farmaco (Code 32)|Medicine (Code 32)|Medicamento (Code 32)|Médicament (Code 32)|Arzneimittel (Code 32)
Codice AIC|AIC code|Código AIC|Code AIC|AIC-Code
Copia codice AIC|Copy AIC code|Copiar código AIC|Copier le code AIC|AIC-Code kopieren
GTIN con cifra di controllo non valida|GTIN with invalid check digit|GTIN con dígito de control no válido|GTIN avec chiffre de contrôle non valide|GTIN mit ungültiger Prüfziffer
Prodotto scaduto|Expired product|Producto caducado|Produit périmé|Abgelaufenes Produkt
Parte non riconosciuta:|Unrecognised part:|Parte no reconocida:|Partie non reconnue :|Nicht erkannter Teil:
Rete Wi-Fi|Wi-Fi network|Red Wi-Fi|Réseau Wi-Fi|WLAN-Netz
Protezione|Security|Seguridad|Sécurité|Sicherheit
Nessuna|None|Ninguna|Aucune|Keine
Rete nascosta|Hidden network|Red oculta|Réseau masqué|Verstecktes Netz
Sì|Yes|Sí|Oui|Ja
Connetti al Wi-Fi|Connect to Wi-Fi|Conectar al Wi-Fi|Se connecter au Wi-Fi|Mit WLAN verbinden
Copia password|Copy password|Copiar contraseña|Copier le mot de passe|Passwort kopieren
Evento|Event|Evento|Événement|Termin
Titolo|Title|Título|Titre|Titel
Inizio|Start|Inicio|Début|Beginn
Fine|End|Fin|Fin|Ende
Luogo|Location|Lugar|Lieu|Ort
Note|Notes|Notas|Notes|Notizen
Aggiungi al calendario|Add to calendar|Añadir al calendario|Ajouter à l'agenda|Zum Kalender hinzufügen
Bonifico SEPA|SEPA transfer|Transferencia SEPA|Virement SEPA|SEPA-Überweisung
Beneficiario|Beneficiary|Beneficiario|Bénéficiaire|Empfänger
Riferimento|Reference|Referencia|Référence|Referenz
Causale|Remittance info|Concepto|Motif|Verwendungszweck
IBAN non valido|Invalid IBAN|IBAN no válido|IBAN non valide|Ungültige IBAN
Copia IBAN|Copy IBAN|Copiar IBAN|Copier l'IBAN|IBAN kopieren
Copia importo|Copy amount|Copiar importe|Copier le montant|Betrag kopieren
Avviso pagoPA|pagoPA notice|Aviso pagoPA|Avis pagoPA|pagoPA-Zahlungsaufforderung
Codice avviso|Notice code|Código de aviso|Code de l'avis|Mitteilungscode
Codice fiscale ente|Entity tax code|NIF de la entidad|Code fiscal de l'organisme|Steuernummer der Stelle
Copia codice|Copy code|Copiar código|Copier le code|Code kopieren
Posizione|Location|Ubicación|Position|Standort
Coordinate|Coordinates|Coordenadas|Coordonnées|Koordinaten
Apri mappa|Open map|Abrir mapa|Ouvrir la carte|Karte öffnen
Numero|Number|Número|Numéro|Nummer
Chiama|Call|Llamar|Appeler|Anrufen
Invia SMS|Send SMS|Enviar SMS|Envoyer un SMS|SMS senden
Oggetto|Subject|Asunto|Objet|Betreff
Invia email|Send email|Enviar correo|Envoyer un e-mail|E-Mail senden
Sito|Site|Sitio|Site|Website
Indirizzo|Address|Dirección|Adresse|Adresse
Collegamento|Link|Enlace|Lien|Verknüpfung
Dati binari|Binary data|Datos binarios|Données binaires|Binärdaten
Byte|Bytes|Bytes|Octets|Bytes
Nome|Name|Nombre|Nom|Name
Azienda|Company|Empresa|Entreprise|Firma
Ruolo|Job title|Cargo|Fonction|Position
Aggiungi ai contatti|Add to contacts|Añadir a contactos|Ajouter aux contacts|Zu Kontakten hinzufügen
Nome della rete|Network name|Nombre de la red|Nom du réseau|Netzwerkname
Cognome|Surname|Apellidos|Nom de famille|Nachname
Sito web|Website|Sitio web|Site web|Website
Descrizione|Description|Descripción|Description|Beschreibung
Bonifico|Transfer|Transferencia|Virement|Überweisung
Importo (€)|Amount (€)|Importe (€)|Montant (€)|Betrag (€)
Scadenza|Expiry|Caducidad|Péremption|Ablaufdatum
Seriale|Serial|Serie|Numéro de série|Seriennummer
Quantità|Quantity|Cantidad|Quantité|Menge
Valore|Value|Valor|Valeur|Wert
Code 32 (farmaci)|Code 32 (Italian medicines)|Code 32 (medicamentos italianos)|Code 32 (médicaments italiens)|Code 32 (italienische Arzneimittel)
Cronologia non salvata: chiudi e riapri l'app|History not saved: close and reopen the app|Historial no guardado: cierra y vuelve a abrir la app|Historique non enregistré : fermez et rouvrez l'application|Verlauf nicht gespeichert: App schließen und neu öffnen
Cronologia non disponibile: chiudi e riapri l'app|History not available: close and reopen the app|Historial no disponible: cierra y vuelve a abrir la app|Historique indisponible : fermez et rouvrez l'application|Verlauf nicht verfügbar: App schließen und neu öffnen
Non è il tag mostrato|This is not the tag shown|No es la etiqueta mostrada|Ce n'est pas le tag affiché|Das ist nicht der angezeigte Tag
GTIN non valido. Con la cifra di controllo: {g}|Invalid GTIN. With the check digit: {g}|GTIN no válido. Con el dígito de control: {g}|GTIN non valide. Avec le chiffre de contrôle : {g}|Ungültige GTIN. Mit Prüfziffer: {g}
Importo non valido|Invalid amount|Importe no válido|Montant non valide|Ungültiger Betrag
GTIN non valido|Invalid GTIN|GTIN no válido|GTIN non valide|Ungültige GTIN
Servono solo cifre: 12 o 13 per EAN-13, 7 o 8 per EAN-8, 11 o 12 per UPC-A|Digits only: 12 or 13 for EAN-13, 7 or 8 for EAN-8, 11 or 12 for UPC-A|Solo cifras: 12 o 13 para EAN-13, 7 u 8 para EAN-8, 11 o 12 para UPC-A|Chiffres uniquement : 12 ou 13 pour EAN-13, 7 ou 8 pour EAN-8, 11 ou 12 pour UPC-A|Nur Ziffern: 12 oder 13 für EAN-13, 7 oder 8 für EAN-8, 11 oder 12 für UPC-A
ITF-14: servono 13 o 14 cifre|ITF-14: 13 or 14 digits needed|ITF-14: se necesitan 13 o 14 cifras|ITF-14 : 13 ou 14 chiffres requis|ITF-14: 13 oder 14 Ziffern nötig
Cifra di controllo sbagliata|Wrong check digit|Dígito de control incorrecto|Chiffre de contrôle incorrect|Falsche Prüfziffer
Testo troppo lungo per questo formato|Text too long for this format|Texto demasiado largo para este formato|Texte trop long pour ce format|Text zu lang für dieses Format
Carattere non ammesso in questo formato|Character not allowed in this format|Carácter no permitido en este formato|Caractère non autorisé dans ce format|Zeichen in diesem Format nicht erlaubt
Unione europea (EMA)|European Union (EMA)|Unión Europea (EMA)|Union européenne (EMA)|Europäische Union (EMA)
elenco non valido|invalid list|lista no válida|liste non valide|ungültige Liste
elenco da scaricare|list to download|lista por descargar|liste à télécharger|Liste herunterladen
SSCC|SSCC|SSCC|SSCC|SSCC
GTIN|GTIN|GTIN|GTIN|GTIN
GTIN contenuto|Contained GTIN|GTIN contenido|GTIN contenu|Enthaltene GTIN
Produzione|Production date|Fecha de producción|Date de production|Herstellungsdatum
Pagamento entro|Due date|Fecha de pago|Date d'échéance|Fällig am
Confezionamento|Packaging date|Fecha de envasado|Date d'emballage|Verpackungsdatum
Da consumarsi preferibilmente entro|Best before|Consumir preferentemente antes de|À consommer de préférence avant|Mindestens haltbar bis
Vendere entro|Sell by|Vender antes de|À vendre avant|Verkaufen bis
Variante|Variant|Variante|Variante|Variante
Seriale terzo|Third-party serial|Serie de terceros|Numéro de série tiers|Fremde Seriennummer
Codice aggiuntivo|Additional code|Código adicional|Code supplémentaire|Zusatzcode
Codice cliente|Customer code|Código de cliente|Code client|Kundennummer
Variante su ordine|Made-to-order variant|Variante bajo pedido|Variante sur commande|Auftragsvariante
Seriale secondario|Secondary serial|Serie secundaria|Numéro de série secondaire|Zweite Seriennummer
Origine|Origin|Origen|Origine|Herkunft
GDTI|GDTI|GDTI|GDTI|GDTI
Estensione GLN|GLN extension|Extensión GLN|Extension GLN|GLN-Erweiterung
Unità contenute|Units contained|Unidades contenidas|Unités contenues|Enthaltene Einheiten
Ordine cliente|Customer order|Pedido del cliente|Commande client|Kundenauftrag
GINC|GINC|GINC|GINC|GINC
GSIN|GSIN|GSIN|GSIN|GSIN
Itinerario|Route|Ruta|Itinéraire|Route
Spedire a (GLN)|Ship to (GLN)|Enviar a (GLN)|Livrer à (GLN)|Liefern an (GLN)
Fatturare a (GLN)|Bill to (GLN)|Facturar a (GLN)|Facturer à (GLN)|Rechnung an (GLN)
Acquistato da (GLN)|Purchased from (GLN)|Comprado a (GLN)|Acheté à (GLN)|Gekauft bei (GLN)
Destinatario finale (GLN)|Ultimate recipient (GLN)|Destinatario final (GLN)|Destinataire final (GLN)|Endempfänger (GLN)
Luogo (GLN)|Location (GLN)|Ubicación (GLN)|Lieu (GLN)|Ort (GLN)
Fatturante (GLN)|Invoicing party (GLN)|Facturador (GLN)|Facturant (GLN)|Rechnungssteller (GLN)
Produzione (GLN)|Production site (GLN)|Lugar de producción (GLN)|Site de production (GLN)|Produktionsstätte (GLN)
Parte (GLN)|Party (GLN)|Parte (GLN)|Partie (GLN)|Partei (GLN)
CAP di consegna|Ship-to postcode|Código postal de entrega|Code postal de livraison|Lieferpostleitzahl
Paese di origine|Country of origin|País de origen|Pays d'origine|Herkunftsland
Scadenza (data e ora)|Expiry (date and time)|Caducidad (fecha y hora)|Péremption (date et heure)|Ablauf (Datum und Uhrzeit)
Protocollo|Protocol|Protocolo|Protocole|Protokoll
Codice nazionale (DE)|National code (DE)|Código nacional (DE)|Code national (DE)|Nationaler Code (DE)
Codice nazionale (FR)|National code (FR)|Código nacional (FR)|Code national (FR)|Nationaler Code (FR)
Codice nazionale (ES)|National code (ES)|Código nacional (ES)|Code national (ES)|Nationaler Code (ES)
Codice nazionale (BR)|National code (BR)|Código nacional (BR)|Code national (BR)|Nationaler Code (BR)
Codice nazionale (PT)|National code (PT)|Código nacional (PT)|Code national (PT)|Nationaler Code (PT)
GRAI|GRAI|GRAI|GRAI|GRAI
GIAI|GIAI|GIAI|GIAI|GIAI
ITIP|ITIP|ITIP|ITIP|ITIP
GSRN fornitore|Provider GSRN|GSRN del proveedor|GSRN du prestataire|GSRN des Anbieters
GSRN destinatario|Recipient GSRN|GSRN del destinatario|GSRN du destinataire|GSRN des Empfängers
Riferimento pagamento|Payment reference|Referencia de pago|Référence de paiement|Zahlungsreferenz
URL del prodotto|Product URL|URL del producto|URL du produit|Produkt-URL
Dato interno|Internal data|Dato interno|Donnée interne|Interne Daten
Peso netto (kg)|Net weight (kg)|Peso neto (kg)|Poids net (kg)|Nettogewicht (kg)
Lunghezza (m)|Length (m)|Longitud (m)|Longueur (m)|Länge (m)
Larghezza (m)|Width (m)|Anchura (m)|Largeur (m)|Breite (m)
Altezza (m)|Height (m)|Altura (m)|Hauteur (m)|Höhe (m)
Superficie (m²)|Area (m²)|Superficie (m²)|Surface (m²)|Fläche (m²)
Volume netto (l)|Net volume (l)|Volumen neto (l)|Volume net (l)|Nettovolumen (l)
Volume netto (m³)|Net volume (m³)|Volumen neto (m³)|Volume net (m³)|Nettovolumen (m³)
Peso lordo (kg)|Gross weight (kg)|Peso bruto (kg)|Poids brut (kg)|Bruttogewicht (kg)
Lunghezza logistica (m)|Logistic length (m)|Longitud logística (m)|Longueur logistique (m)|Logistische Länge (m)
Larghezza logistica (m)|Logistic width (m)|Anchura logística (m)|Largeur logistique (m)|Logistische Breite (m)
Altezza logistica (m)|Logistic height (m)|Altura logística (m)|Hauteur logistique (m)|Logistische Höhe (m)
Superficie logistica (m²)|Logistic area (m²)|Superficie logística (m²)|Surface logistique (m²)|Logistische Fläche (m²)
Volume lordo (l)|Gross volume (l)|Volumen bruto (l)|Volume brut (l)|Bruttovolumen (l)
Volume logistico (m³)|Logistic volume (m³)|Volumen logístico (m³)|Volume logistique (m³)|Logistisches Volumen (m³)
Importo con valuta|Amount with currency|Importe con moneda|Montant avec devise|Betrag mit Währung
Prezzo|Price|Precio|Prix|Preis
Prezzo con valuta|Price with currency|Precio con moneda|Prix avec devise|Preis mit Währung
NFC|NFC|NFC|NFC|NFC
autorizzata|authorised|autorizada|autorisée|zugelassen
sospesa|suspended|suspendida|suspendue|ausgesetzt
ritirata|withdrawn|retirada|retirée|zurückgezogen
Lingua|Language|Idioma|Langue|Sprache
Elenco dei farmaci di|Medicines list for|Lista de medicamentos de|Liste des médicaments de|Arzneimittelliste für
Il tag è bloccato in sola lettura|The tag is locked read-only|La etiqueta está bloqueada en solo lectura|Le tag est verrouillé en lecture seule|Der Tag ist schreibgeschützt
Questo tag non supporta NDEF|This tag doesn't support NDEF|Esta etiqueta no admite NDEF|Ce tag ne prend pas en charge NDEF|Dieser Tag unterstützt kein NDEF
Questo tag non si può bloccare|This tag can't be locked|Esta etiqueta no se puede bloquear|Ce tag ne peut pas être verrouillé|Dieser Tag kann nicht gesperrt werden
Blocco non riuscito|Locking failed|Bloqueo fallido|Échec du verrouillage|Sperren fehlgeschlagen
Questo telefono non legge i MIFARE Classic|This phone can't read MIFARE Classic|Este teléfono no lee MIFARE Classic|Ce téléphone ne lit pas les MIFARE Classic|Dieses Telefon kann MIFARE Classic nicht lesen
Nessuna app può aprire questo contenuto|No app can open this content|Ninguna app puede abrir este contenido|Aucune appli ne peut ouvrir ce contenu|Keine App kann diesen Inhalt öffnen
Nessuna app adatta installata|No suitable app installed|No hay ninguna app adecuada instalada|Aucune appli adaptée installée|Keine passende App installiert
Fotocamera|Camera|Cámara|Appareil photo|Kamera
Torcia|Torch|Linterna|Lampe|Taschenlampe
Chiudi|Close|Cerrar|Fermer|Schließen
Fatto|Done|Hecho|Terminé|Fertig
Ricerca in corso…|Searching…|Buscando…|Recherche…|Suche läuft…
Cerca i prodotti online|Look up products online|Buscar productos en línea|Chercher les produits en ligne|Produkte online suchen
Limite giornaliero di UPCitemdb raggiunto: riprova domani|UPCitemdb daily limit reached: try again tomorrow|Límite diario de UPCitemdb alcanzado: inténtalo mañana|Limite quotidienne d'UPCitemdb atteinte : réessayez demain|Tageslimit von UPCitemdb erreicht: morgen erneut versuchen
100 ricerche al giorno|100 searches a day|100 búsquedas al día|100 recherches par jour|100 Suchen pro Tag
Anno|Year|Año|Année|Jahr
Musica|Music|Música|Musique|Musik
Tracce|Tracks|Pistas|Pistes|Titel
Etichetta|Label|Sello|Label|Label
Paese|Country|País|Pays|Land
Categoria|Category|Categoría|Catégorie|Kategorie
Marca|Brand|Marca|Marque|Marke
Modello|Model|Modelo|Modèle|Modell
Editore|Publisher|Editorial|Éditeur|Verlag
Pagine|Pages|Páginas|Pages|Seiten
ISBN|ISBN|ISBN|ISBN|ISBN
domani|tomorrow|mañana|demain|morgen
Carta d'imbarco|Boarding pass|Tarjeta de embarque|Carte d'embarquement|Bordkarte
Passeggero|Passenger|Pasajero|Passager|Passagier
Volo|Flight|Vuelo|Vol|Flug
Tratta|Route|Trayecto|Trajet|Strecke
Data|Date|Fecha|Date|Datum
Posto|Seat|Asiento|Siège|Sitzplatz
Classe|Class|Clase|Classe|Klasse
Numero d'imbarco|Boarding number|Número de embarque|Numéro d'embarquement|Boarding-Nummer
Codice di prenotazione|Booking reference|Código de reserva|Référence de réservation|Buchungscode
Stato del volo|Flight status|Estado del vuelo|Statut du vol|Flugstatus
Partenza|Departure|Salida|Départ|Abflug
Arrivo|Arrival|Llegada|Arrivée|Ankunft
Terminal|Terminal|Terminal|Terminal|Terminal
Gate|Gate|Puerta|Porte|Gate
Nastro bagagli|Baggage belt|Cinta de equipaje|Tapis bagages|Gepäckband
Previsto|Scheduled|Programado|Prévu|Planmäßig
In ritardo|Delayed|Retrasado|Retardé|Verspätet
Partito|Departed|Despegado|Parti|Abgeflogen
Atterrato|Landed|Aterrizado|Atterri|Gelandet
Cancellato|Cancelled|Cancelado|Annulé|Annulliert
Dirottato|Diverted|Desviado|Dérouté|Umgeleitet
Aggiornato alle {ora}|Updated at {ora}|Actualizado a las {ora}|Mis à jour à {ora}|Aktualisiert um {ora}
Volo non trovato|Flight not found|Vuelo no encontrado|Vol introuvable|Flug nicht gefunden
Stato non disponibile|Status not available|Estado no disponible|Statut indisponible|Status nicht verfügbar
Indirizzo non ammesso|Address not allowed|Dirección no permitida|Adresse non autorisée|Adresse nicht erlaubt
`;
var TRADUZIONI = {};
(function () {
  var k = { en: 1, es: 2, fr: 3, de: 4 }[LINGUA];
  if (!k) return;
  TESTI.split('\n').forEach(function (r) { var c = r.split('|'); if (c.length === 5) TRADUZIONI[c[0]] = c[k]; });
})();
function T(s) { var t = TRADUZIONI[s]; return t == null ? s : t; }
/** Testo con valori: Tf('{n} codici', { n: 3 }). */
function Tf(s, v) { return T(s).replace(/\{(\w+)\}/g, function (_, k) { return v[k] == null ? '' : v[k]; }); }
function cambiaLingua(l) { localStorage.setItem('imago.lingua', l); location.reload(); }

// testi fissi della pagina (barra in basso): tradotti appena c'è il documento
document.addEventListener('DOMContentLoaded', function () {
  var fab = document.querySelector('#fab span');
  if (fab) { fab.textContent = T('Scansiona'); fab.parentNode.setAttribute('aria-label', T('Scansiona')); }
  Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) {
    var n = b.lastChild;
    if (n && n.nodeType === 3 && n.textContent.trim()) n.textContent = T(n.textContent.trim());
  });
});
