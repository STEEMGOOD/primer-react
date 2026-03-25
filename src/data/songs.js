function parseLyrics(source) {
  return source
    .trim()
    .split('\n')
    .map((line, index) => {
      const match = line.match(/^\[(\d{2}):(\d{2}\.\d{2})\]\s?(.*)$/);

      if (!match) {
        return null;
      }

      const minutes = Number(match[1]);
      const seconds = Number(match[2]);

      return {
        id: `${minutes}-${seconds}-${index}`,
        time: minutes * 60 + seconds,
        text: match[3].trim(),
      };
    })
    .filter(Boolean);
}

function splitWords(text) {
  return text
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean);
}

function getWordWeight(word) {
  const normalized = word.replace(/[^\p{L}\p{N}]/gu, '');
  const baseLength = Math.max(normalized.length, 1);
  const punctuationBonus = /[,.!?;:]/.test(word) ? 0.35 : 0;
  const emphasisBonus = /[-']/.test(word) ? 0.12 : 0;
  const compactnessFactor = baseLength <= 2 ? 0.68 : baseLength <= 4 ? 0.9 : 1;

  return Math.max(baseLength * compactnessFactor + punctuationBonus + emphasisBonus, 0.75);
}

function estimateSpeechWindow(wordWeights) {
  return wordWeights.reduce((total, weight) => total + 0.14 + weight * 0.072, 0);
}

function createWordLyrics(lyrics, syncProfile = {}) {
  const {
    speechRate = 1,
    gapUse = 0.26,
    tailBias = 1,
    indexedBlend: indexedBlendOverride,
    lastWordHoldBias = 1,
  } = syncProfile;

  return lyrics.flatMap((line, lineIndex) => {
    const words = splitWords(line.text);

    if (!words.length) {
      return [];
    }

    const nextLine = lyrics[lineIndex + 1];
    const gapToNextLine = Math.max(
      (nextLine?.time ?? line.time + Math.max(words.length * 0.42, 2.4)) - line.time,
      words.length * 0.16
    );
    const tailWindow = Math.min(Math.max(Math.min(Math.max(gapToNextLine * 0.12, 0.14), 0.36) * tailBias, 0.12), 0.44);
    const availableRevealWindow = Math.max(gapToNextLine - tailWindow, words.length * 0.14);
    const wordWeights = words.map(getWordWeight);
    const totalWeight = wordWeights.reduce((sum, weight) => sum + weight, 0);
    const estimatedSpeechWindow = estimateSpeechWindow(wordWeights) * speechRate;
    const relaxedRevealWindow =
      estimatedSpeechWindow + Math.max(availableRevealWindow - estimatedSpeechWindow, 0) * gapUse;
    const revealWindow = Math.max(Math.min(availableRevealWindow, relaxedRevealWindow), words.length * 0.14);
    const indexedBlend = indexedBlendOverride ?? (words.length >= 7 ? 0.38 : 0.28);

    let accumulatedWeight = 0;

    return words.map((word, wordIndex) => {
      const wordWeight = wordWeights[wordIndex];
      const nextAccumulatedWeight = accumulatedWeight + wordWeight;
      const weightedProgress = accumulatedWeight / totalWeight;
      const nextWeightedProgress = nextAccumulatedWeight / totalWeight;
      const indexedProgress = wordIndex / words.length;
      const nextIndexedProgress = (wordIndex + 1) / words.length;
      const progress = weightedProgress * (1 - indexedBlend) + indexedProgress * indexedBlend;
      const nextProgress =
        wordIndex === words.length - 1
          ? 1
          : nextWeightedProgress * (1 - indexedBlend) + nextIndexedProgress * indexedBlend;
      const start = line.time + revealWindow * progress;
      const nextStart = line.time + revealWindow * nextProgress;
      const hold =
        wordIndex === words.length - 1
          ? Math.min(Math.max(gapToNextLine - revealWindow + tailWindow * lastWordHoldBias, 0.18), 0.62)
          : Math.min(Math.max(nextStart - start, 0.08), 0.34);
      const item = {
        id: `${line.id}-word-${wordIndex}`,
        word,
        time: Number(start.toFixed(3)),
        end: Number((start + hold).toFixed(3)),
        lineIndex,
      };

      accumulatedWeight = nextAccumulatedWeight;
      return item;
    });
  });
}

const songSyncProfiles = {
  '505': {
    speechRate: 1.05,
    gapUse: 0.3,
    tailBias: 1.08,
  },
  Aguacero: {
    speechRate: 0.94,
    gapUse: 0.18,
    tailBias: 0.92,
    indexedBlend: 0.34,
  },
  Baticano: {
    speechRate: 0.91,
    gapUse: 0.16,
    tailBias: 0.9,
    indexedBlend: 0.34,
  },
  'Como Antes': {
    speechRate: 1.02,
    gapUse: 0.28,
    tailBias: 1.04,
  },
  KLOuFRENS: {
    speechRate: 1.04,
    gapUse: 0.3,
    tailBias: 1.06,
  },
  WELTiTA: {
    speechRate: 1.08,
    gapUse: 0.32,
    tailBias: 1.08,
  },
  'NO ME QUIERO CASAR': {
    speechRate: 0.95,
    gapUse: 0.22,
    tailBias: 0.95,
    indexedBlend: 0.34,
  },
  Tormenta: {
    speechRate: 1.1,
    gapUse: 0.34,
    tailBias: 1.1,
    lastWordHoldBias: 1.08,
  },
  'See You Again': {
    speechRate: 1.02,
    gapUse: 0.28,
    tailBias: 1.02,
  },
  'WHERE SHE GOES': {
    speechRate: 0.96,
    gapUse: 0.22,
    tailBias: 0.95,
    indexedBlend: 0.34,
  },
};

const rawSongs = [
  {
    title: '505',
    artist: 'Arctic Monkeys',
    file: '/505.mp3',
    mood: 'love',
    accent: 'ivory',
    lyrics: parseLyrics(`
[00:12.35] I'm going back to 505
[00:16.45] If it's a seven-hour flight or a 45-minute drive
[00:23.55] In my imagination, you're waiting lying on your side
[00:30.18] With your hands between your thighs
[00:36.02] 
[00:40.82] Stop and wait a sec'
[00:43.82] Oh, when you look at me like that, my darling, what did you expect?
[00:50.83] I'd probably still adore you with your hands around my neck
[00:57.58] Or I did last time I checked
[01:02.37] 
[01:08.23] Not shy of a spark
[01:11.60] A knife twists at the thought that I should fall short of the mark
[01:18.52] Frightened by the bite, though it's no harsher than the bark
[01:25.43] The middle of adventure is such a perfect place to start
[01:34.68] I'm going back to 505
[01:38.57] If it's a seven-hour flight or a 45-minute drive
[01:45.75] In my imagination, you're waiting lying on your side
[01:52.49] With your hands between your thighs
[01:57.99] 
[02:28.73] But I crumble completely when you cry
[02:33.68] It seems like once again you've had to greet me with goodbye
[02:40.47] I'm always just about to go and spoil a surprise
[02:47.15] Take my hands off of your eyes too soon
[02:52.74] 
[02:56.53] I'm going back to 505
[03:00.85] If it's a seven-hour flight or a 45-minute drive
[03:07.84] In my imagination, you're waiting lying on your side
[03:14.50] With your hands between your thighs and a smile
[03:18.96]
`),
  },
  {
    title: 'Aguacero',
    artist: 'Bad Bunny',
    file: '/aguacero.mp3',
    mood: 'fire',
    accent: 'amber',
    lyrics: parseLyrics(`
[00:14.69] Ey, ey
[00:16.10]
[00:21.29] Ey, ey
[00:22.76] Me tienes el bicho ansioso, hey, ey
[00:25.86] Quedate en cuatro, que se ve precioso
[00:28.53] Ese culito es un tramposo, ey
[00:30.94] Si abres una iglesia, me hago religioso
[00:33.84] Exquisito, delicioso
[00:35.92] Me la como y ni reposo, ey, ey
[00:39.07] Baby, lo nuestro es amistoso, je
[00:41.48] Pero si tu quieres, cuando sea, soy tu esposo
[00:44.60] Okay, si, si
[00:46.74] Encima de mi fue que te conoci, ey
[00:49.70] Ey, mami, tu eres asi
[00:52.27] No te hagas, yo tambien soy asi
[00:55.06] Okay, si, si
[00:57.37] Encima de mi fue que te conoci
[01:00.37] Ey, mami, tu eres asi
[01:02.83] No te haga, yo tambien soy asi
[01:05.00] Porque yo soy un cuero y tu tambien
[01:09.24] Y tu tambien
[01:10.00] Si el calor es de noventa, el aguacero es de cien
[01:14.02] Vamo' a pasarla bien
[01:15.83] Yo soy un cuero y tu tambien
[01:19.64] Y tu tambien
[01:20.64] Si el calor es de noventa, el aguacero es de cien
[01:24.61] Vamo' a pasarla bien
[01:26.46] Pero dale easy, easy, ey
[01:30.08] Que sabes que soy pisci', ey
[01:32.36] Y enamorarme es bien facil, ey
[01:34.99] Pero olvidarme es dificil
[01:36.97] Mami, dale, easy, easy, ey
[01:40.55] Que sabes que soy pisci', je
[01:42.98] Y enamorarme es bien facil, ey
[01:45.64] Pero olvidarme es dificil
[01:50.02] Y nadie se ha enterado
[01:52.12] To' los mensajes archivado'
[01:54.58] La baby estudio psicologia
[01:56.67] Y conmigo hizo el doctorado, me tiene desquiciado
[02:01.54] Ey, tu me prendes como fosforo
[02:04.16] Contigo hasta en los semaforos, ey
[02:06.65] Yo no se que opina el horoscopo, no
[02:09.34] Pero pichea, ven y partelo
[02:11.10] Corriendo Can-Am, hasta encajarno' en la orilla
[02:13.86] Vo'a buscarme novia pa que tu seas mi chilla, ey
[02:17.21] Te gusta ir a la milla, ey
[02:20.07] Baby, usame de silla
[02:21.63] Si quieres madrugo pa hacertelo temprano
[02:25.28] En lo que acaba el verano
[02:27.11] Todos dicen que ese culo lo hizo el cirujano
[02:30.04] Y fue Diosito con sus propias mano'
[02:33.32] Ey, ey, ey
[02:35.71] Siempre te doy con los troyano', ey, ey
[02:40.16] Si preguntan, di que somos primos lejano', ja, ja
[02:44.36] Ey, ey, ja, ja, ey
[02:48.55] Tranquila, no te voy a decir "te amo"
[02:51.61] Na, na
[02:53.07] Porque yo soy un cuero y tu tambien
[02:57.22] Y tu tambien
[02:58.39] Si el calor es de noventa, el aguacero es de cien
[03:02.33] Vamo' a pasarla bien
[03:03.62] Porque yo soy un cuero y tu tambien
[03:06.97] Y tu tambien
[03:08.99] Si el calor es de noventa, el aguacero es de cien
[03:12.60] Vamo' a pasarla bien
[03:14.41] Pero dale easy, easy, ey
[03:18.12] Que sabes que soy pisci', ey
[03:20.52] Y enamorarme es bien facil, ey
[03:23.10] Pero olvidarme es dificil, ey
[03:26.09]
`),
  },
  {
    title: 'Baticano',
    artist: 'Bad Bunny',
    file: '/baticano.mp3',
    mood: 'night',
    accent: 'pearl',
    lyrics: parseLyrics(`
[00:00.15] Tal ve' mi musica no sea sana
[00:01.80] Pero yo no me invente el sexo ni la marihuana-huana
[00:18.38] Ey, ey, ey, ey
[00:22.37] Donde tan la' bellaca'? Que alcen la mano
[00:24.78] Un perreo ma' y no' vamo'
[00:27.95] Pal' Vaticano, llama a tu mai' pa' pedirle la mano, ey
[00:33.09] Estaba en el infierno cuando con una diabla me encontre
[00:38.42] Estaba vendiendo el alma y de una se la compre
[00:42.85] Ella esta bien rica, la amiga e' ma' rica, vamonos lo' tre'
[00:47.37] Vamonos lo' tre', si
[00:51.12] Donde 'tamo'? Yo no se
[00:53.26] Quien tu ere'? Yo no se
[00:55.65] Dios mio, perdoname porque otra ve' peque
[01:00.04] Ta' bellaca, yo lo se, vamo' a chingar, yo lo se
[01:04.58] Dios mio, perdoname, ey, ey
[01:08.04] La disco ta prendia porque llegue yo
[01:10.20] Quien e' el ma' duro? To's saben que yo
[01:12.53] El capo ta en contra, por ley se guayo
[01:14.84] Conecta'o en PR y en Nueva York, York, York, York, ja
[01:19.59] Esta la hice pa sacarlo' por techo
[01:21.95] Que ma' vo' a hacer si ya yo te lo he hecho?
[01:24.93] Ya yo te lo he hecho, si
[01:27.33] Esto lo hago en lo' fonio'
[01:29.49] Toni Kroos en Alemania
[01:30.85] El que le enseno, Harry, como se hace magia?
[01:33.45] El ma' duro en PR, mudate pa Pennsylvania
[01:36.17] Si, si, no te moleste'
[01:37.82] No, no, no, no te moleste'
[01:40.11] Ojala suene' conmigo cuando te acueste', ja, ja
[01:44.92] Le meto a la' yale', le meto a la' bicha'
[01:49.04] Madre soltera asi como Licha, ey, ey
[01:53.56] Me beso con Villana, me beso con Tokischa, ey
[01:58.22] El que no le guste, je, e' porque no chicha
[02:01.42] Cha-cha-cha-cha-cha-cha
[02:03.53] Donde 'tamo'? Yo no se
[02:06.11] Quien tu ere'? Yo no se
[02:08.58] Dios mio, perdoname
[02:10.53] Porque otra ve' peque
[02:12.93] Ta' bellaca, yo lo se, vamo' a chingar, yo lo se
[02:17.44] Dios mio, perdoname, ey
[02:21.98] Tal ve' mi musica no sea sana
[02:23.66] Pero yo no me invente el sexo ni la marihuana
[02:26.09] Pal carajo lo' que me critican
[02:28.04] Estamo' haciendo chavo' y eso les pica, ey
[02:31.09] Aqui to's fornican
[02:32.58] La mesera y el que predica
[02:34.88] Acho, mami, esta' bien rica!
[02:36.99] Enviame fotito' de la Young Mika
[02:39.50] Que me tiene overthinkin'
[02:41.53] La noche se puso kinky
[02:43.08] Tre' dedo' en el toto, en el culo, el pinky
[02:45.36] La' mona' violeta como Inky Winky
[02:47.76] Una nalgada y la dejo como Po, ey
[02:50.41] Le doy por donde hace pipi, por donde hace popo
[02:52.74] Dios te ta mirando, Dios te ta escuchando
[02:56.03] Eso e' lo que le 'tamo' ensenando a nuestros hijos
[02:57.88] Ey, pa creer en Dios no hay que ser ministro
[03:00.82] Ningun hombre en la tierra tiene el derecho 'e juzgar en el nombre de Cristo
[03:05.56] Yo se que a El sin cojone' le tiene como yo me visto hoy
[03:09.09] Si manana baja, puede ser que me pille en la disco
[03:13.53] Y si El lo ve to', yo se que me ha visto
[03:15.99] Bien borracho en el VIP
[03:18.86] Se sabe de memoria a la' que le meti
[03:22.46] Si te dije: "Te amo, mi amor", otra ve' te menti
[03:27.21] Otra ve' te menti
[03:29.38] Otra ve' te menti
[03:35.27] Donde 'tamo'? Yo no se
[03:37.40] Quien tu ere'? Yo no se
[03:39.71] Dios mio perdoname, porque otra ve' peque
[03:44.41] Ta' bellaca yo lo se, vamo' a chingar, yo lo se
[03:48.92] Dios mio perdoname
[03:51.20] Tal ve' mi musica no
[03:52.06] Su-su-su-su-su-su-su
[03:52.83]
`),
  },
  {
    title: 'Como Antes',
    artist: 'Bad Bunny',
    file: '/como-antes.mp3',
    mood: 'love',
    accent: 'rose',
    lyrics: parseLyrics(`
[00:15.47] Yeh-yeh-yeh-yeh, ey
[00:18.73] Ayer me acorde de la primera vez, ey
[00:23.38] Que te hice reir, de cuando te busque
[00:28.01] Que buenos tiempos aquellos, ey
[00:32.74] Recuerdos muy bellos, ey
[00:37.43] Cuando te montaste y cambiaste la estacion
[00:41.81] "Nada de reggaeton", ey, "ponme otra cancion"
[00:46.56] Baby, lo que tu digas, ey, to lo que tu pidas
[00:50.96] Yo por ti, doy la vida, soy tuyo de por vida, ey
[00:55.55] Yo te complacia, tu me complacia'
[01:00.21] En el cuarto prendiendo despues que te lo hacia
[01:05.27] Donde, donde quedaron esos dias?
[01:09.92] Por que, por que?
[01:12.19] Ya nada es como antes
[01:17.13] Nada es como antes
[01:21.12] Ya nada es como antes
[01:26.37] Nada es como antes
[01:30.49] Eh, ey, ya lo trate, ya lo trate
[01:36.10] Borre el Netflix, fui a Blockbuster y una movie alquile
[01:41.11] Te hable por el Messenger y por MySpace
[01:46.42] Los Simpsons a las cuatro, y pa'l cuatro, a las seis, ey
[01:52.42] Saque la' fotos del cajon
[01:54.80] Y mis tenis no se ven, te estoy pisando el mahon
[01:59.29] Pase la Gold, en el Game Boy, ey, ey
[02:05.16] Pero nada cambia, sigue siendo hoy
[02:11.46] Llene el album de estampitas, te escribi una cartita
[02:16.75] Me puse una curita, ey, ey
[02:21.11] Las peleas de boxeo, to' los partys de perreo
[02:25.77] Amigos que no veo, ey, ey
[02:30.41] Me puse a jugar Tazo', ya no te vo'a hacer caso
[02:34.82] Tus beso' y tus abrazo', yeh-yeh
[02:39.54] El pasado no vira, la forma en que me miras
[02:43.84] Las canciones de Shakira
[02:47.41] Ya nada es como antes
[02:51.35] Nada es como antes
[02:56.08] Ya nada es como antes
[03:00.73] Nada es como antes
[03:05.46] Ayer me acorde de la primera vez, ey
[03:11.95] Que te hice reir, de cuando te busque, ey
[03:16.69] Ayer me acorde
[03:21.22] Por que, por que ya nada es como antes?
[03:28.46] Nada es como antes
[03:32.87] Ya nada es como antes
[03:37.85] Nada es como antes
[03:41.96]
`),
  },
  {
    title: 'KLOuFRENS',
    artist: 'Bad Bunny',
    file: '/kloufrens.mp3',
    mood: 'night',
    accent: 'lavender',
    lyrics: parseLyrics(`
[00:09.23] Como diablos vo'a olvidarte si ya te vi sin ropa?
[00:14.70] Wow, que obra de arte, se que prometi que iba a alejarme
[00:19.12] Pero como quiere' que me vaya bien?
[00:21.73] Si tu no me saca' de los close friends
[00:24.18] Me paso stalkeandote pa' ver que hace'
[00:26.87] Enchula'o, puede que se me pase
[00:29.55] Pero como quiere' que me vaya bien?
[00:32.20] Si tu no me saca' de los close friends
[00:34.53] Me paso stalkeandote pa' ver que hace'
[00:37.47] Enchula'o, puede que se me pase
[00:40.36] Como diablo' vo'a olvidarte?
[00:44.05] Si cuando estoy solo y prendo lo que hago es pensarte
[00:50.73] Mami, me dejaste hipnotiza'o, coloniza'o
[00:53.95] Otra galla como tu todavia no ha pisa'o
[00:56.94] Ese totito era bello, precioso, cute
[01:00.20] Me dejaste envicia'o, ey
[01:02.46] Pelinegra o blondie, ma, tu ere' la baby
[01:05.07] Dando vuelta' por la SanSe escuchando a Dei V y a Ousi
[01:08.41] To' lo mio es tuyo, si quiere' te doy la OC
[01:11.18] Quiero comerte esos labio' glossy
[01:13.15] Oh, si, mmm
[01:15.91] Esto no tiene que pasar, no
[01:20.03] Pero veo el circulito verde y me vuelvo a ilusionar
[01:24.41] Tu ere' mala, tu lo hace' intencional
[01:27.47] Una player profesional
[01:29.79] Total, esto no iba a funcionar
[01:32.29] Pero te veo y me vuelvo a ilusionar
[01:34.89] Tu ere' mala, tu lo hace' intencional
[01:37.32] A tu nombre me lo voy a lesionar
[01:40.13] 'Ta cabron que pa' ti es normal
[01:42.98] Pero como quiere' que me vaya bien?
[01:45.45] Si tu no me saca' de los close friends
[01:48.04] Mmm-mmm, mmm-mmm, mmm-mmm, mmm-mmm
[02:04.10] Dime que paso, mi amor
[02:07.19] Que ya no me envia' los bueno' dia' por la manana
[02:12.62] Y en la noche ante' de acostarte ya no me llamas
[02:17.88] Sera que ya encontraste a alguien ma' y me cambiaste?
[02:28.16] Esta cabron como de tu vida ya desapareci
[02:32.33] Que triste que termino asi, que termino asi
[02:40.01] Sera que a otro ahora le cuentas tu dia
[02:45.02] Y lo hace' reir con los chiste' que tu me hacia'?
[02:48.89] No tengo stickers nuevo', mami, porque ya tu no me los envia'
[02:53.27] Te fuiste cuando mas yo te queria
[02:56.45] Y ya nadie sabra lo que tu y yo pudo ser
[03:01.74] Que triste, no conocera' esa parte de mi que yo se que te iba a gustar
[03:07.61] Y nadie sabra lo que tu y yo pudo ser
[03:12.05] Que triste, no conoceras
[03:14.70] Esa parte de mi que yo a nadie le suelo mostrar
[03:17.88]
`),
  },
  {
    title: 'WELTiTA',
    artist: 'Bad Bunny, Chuwi',
    file: '/weltita.mp3',
    mood: 'sunset',
    accent: 'gold',
    lyrics: parseLyrics(`
[00:11.35] Baby te vo'a dar una vuelta por la playita
[00:15.13] Te vo'a llenar de besito' la carita
[00:18.02] Un dia conmigo es lo que tu necesita'
[00:21.14] Sonriendo tu te ves mas bonita
[00:24.20] Baby te vo'a dar una vuelta por la playita
[00:27.30] Te vo'a llenar de besito' la carita
[00:30.51] Un dia conmigo es lo que tu necesita'
[00:34.22] Sonriendo tu te ves mas bonita
[00:39.63] Baby yo se, baby yo se
[00:42.59] La vida es asi, la vida es asi
[00:45.08] Eh-eh, ey
[00:47.67] Pero ponte el traje 'e bano mami que te vo'a buscar
[00:51.15] Te dejo mojaita el sol te va a secar, si te va a quemar
[00:56.10] Tu ere' mi cancion favorita y en repeat te vo'a tocar, ey
[01:00.94] Te la vo'a aplicar
[01:02.35] Quiero dibujar corazoncito' en la orilla
[01:05.76] Tranquila mami yo te cargo la silla
[01:08.69] Eso' ojitos lindo' me encantan como brillan
[01:11.79] Como una diosa puede ser tan sencilla?, ey
[01:17.21] Y por un beso de la flaca yo daria lo que fuera
[01:21.99] Tu me dice' si adentro o afuera
[01:24.97] Debajo del agua nadie se entera
[01:28.05] Baby, te vo'a dar una vuelta por la playita
[01:31.70] Te vo'a llenar de besito' la carita
[01:34.69] Un dia conmigo es lo que tu necesita'
[01:38.13] Sonriendo tu te ves mas bonita
[01:41.10] Baby, te vo'a dar una vuelta por la playita
[01:44.16] Te vo'a llenar de besito' la carita
[01:48.10] Contigo me siento distinto
[01:51.08] Hay algo cuando nos miramo'
[01:54.29] Y en el pozo nos dimos la mano
[01:56.65] Y gritamo': "Jacinto!"
[02:01.40] Cuando no estoy en la buena
[02:03.81] Tu me lleva' a hacer castillo' de arena
[02:06.89] Y los castillo' se convierten en aldea'
[02:10.31] Un pueblito donde no existen problema'
[02:13.63] Y ahi sonamos con un futuro
[02:16.10] Que estemo' bien, no hace falta mucho
[02:19.43] Por un segundo no' olvidamos de to'
[02:22.96] Aqui solo somos tu y yo
[02:26.01] Vamo' a besarno' frente a las olas
[02:28.73] Aunque sea de piquito, de piquito, de piquito pin-pin
[02:32.33] Vamo' a besarno' frente a las olas
[02:34.95] Hay mucho mosquito en la costa baby vo'a poner un screen
[02:39.13] Vamo' a besarno' frente a las olas
[02:41.26] Suda'ita' el sol te da y eso brilla como blin-blin
[02:45.21] Vamo' a besarno' frente a las olas
[02:47.79] Vamo' a quedarno' por Maya despues te llevo a Paris
[02:51.76] Por eso es que me gusta ir contigo a la playita
[02:54.29] Y llenarte de besitos la carita
[02:57.50] Y un dia juntito' es lo que yo necesito
[03:00.65] Sonriendo tu te ves mas bonito
[03:04.85]
`),
  },
  {
    title: 'NO ME QUIERO CASAR',
    artist: 'Bad Bunny',
    file: '/no-me-quiero-casar.mp3',
    mood: 'night',
    accent: 'silver',
    lyrics: parseLyrics(`
[00:00.63] Y si tu man te quiere parar, dile que no
[00:03.34] Modelale y corre a la disco, yeah
[00:05.44] Porque tu man, ah
[00:06.52] Porque tu man, ah
[00:07.67] Porque tu, porque tu, porque tu
[00:11.23]
[00:17.88] Ey
[00:18.60] Que levante la mano to' el que esta haciendo dinero
[00:21.24] Que venga el Ano Nuevo y yo voy a josearlo entero
[00:23.50] Un dia de esto' llega mi amor verdadero
[00:26.07] Pero, quiero hacerme rico primero
[00:28.86] 2026 y yo sigo soltero
[00:31.17] W, ando con to' mis vaquero'
[00:33.47] Me monte en la Cybertruck y me acorde de la Montero
[00:36.63] De los viejos tiempo'
[00:38.21] Ya mismo me hago bi, sin dejar de ser hetero
[00:40.63] Ya mismo vo'a tener un hijo, un heredero
[00:43.10] Vo'a extranar la calle, la disco y el putero
[00:45.32] Pero yo voy a seguir hasta que me caiga 'el caballo y se me pierda el sombrero, je
[00:50.53] Este ano sera mejor que el anterior, yo lo se
[00:55.44] Que tu te ve' mejor en ropa interior, yo lo se, yo lo se, ey
[01:00.04] Yo sere tu amante bandido, Miguel Bose
[01:03.61] Pero hasta ahi, woh, hasta ahi, mami, hasta ahi
[01:07.06] Vamo' a vivir el hoy
[01:08.68] Porque manana yo no se que va a pasar
[01:11.16] Me siento triste, pero se me va a pasar, je
[01:14.29] Mi vida esta cabrona, ey
[01:16.78] Yo no me quiero casar
[01:18.75] La-la-la, la, la, la, la
[01:21.48] Yo no me quiero casar, ey
[01:23.94] Por ahora celibato, voy a gozar un rato
[01:26.52] Yo no me quiero casar
[01:28.02] 2016, arrebata'o con las Cazal
[01:30.48] Mi casa algun dia seis millone' va a tazar
[01:33.07] Al corillo entero los voy a engrasar
[01:35.34] La vida es bonita, la voy a abrazar
[01:37.66] Trabajando con cojone', aqui nada fue al azar
[01:39.85] Malas vibras pa'l carajo, a mi nadie me va a atrasar, ey
[01:43.54] Sorry por bostezar, ey
[01:45.50] Pero es que me aburro facil
[01:48.06] Si me gusta, yo lo quiero
[01:49.71] Me pongo pa' eso y lo tengo facil
[01:53.07] Una vez me iba a casar
[01:54.43] Gracias a Dios que no, wow, diablo, pero casi, ey
[01:59.38] Viendo la ciudad de Nueva York monta'o en taxi
[02:03.11] Me puse a sonar
[02:04.14] Y dije: "Mi futuro tengo que cambiarlo hoy"
[02:07.12] Porque manana yo no se que va a pasar
[02:09.21] Me siento triste, pero se me va a pasar, je
[02:12.66] Mi vida esta cabrona, ey
[02:14.97] Yo no me quiero casar
[02:17.35] La-la-la, la, la, la, la
[02:19.71] Yo no me quiero casar
[02:21.17] Yo volvere a nacer
[02:22.02] Asi quisiera hacer
[02:23.40] Para todas las babygyal
[02:25.03] Me gusta el vino tinto, los atardeceres
[02:29.62] La risa de mis amigos, la mirada de las mujere'
[02:34.37] Que tu quiere' estar conmigo, tu no sabes lo que quiere'
[02:39.39] Baby, yo soy un peligro, ey
[02:43.20] Yo por nadie vo'a cambiar, ey
[02:46.31] Siempre vo'a campear, mami
[02:48.62] Me voy a trampear
[02:50.42] Hoy voy pa' la calle, je, acaba'o de recortar
[02:53.90] Yo soy Bad Bunny, no fulano de tal
[02:56.49] Gracia' a la vida pudimo' conectar
[02:58.76] Tu me gustas, no vaya' a malinterpretar
[03:01.26] Pero estoy enfoca'o, puesto pa' apretar
[03:03.74] Por el momento contigo no puedo estar, je
[03:07.01] Yo siempre he sido un hijueputa, desde Head Start, je
[03:10.77] Cierra la puerta cuando salga' y pon el "no molestar"
[03:13.81] Oah
[03:18.52] Oah
[03:22.44] Oh, oah
[03:25.88]
[03:28.24] Oah
[03:29.46]
`),
  },
  {
    title: 'Tormenta',
    artist: 'Gorillaz, Bad Bunny',
    file: '/tormenta.mp3',
    mood: 'storm',
    accent: 'ice',
    lyrics: parseLyrics(`
[00:14.50] The sun in the storm
[00:17.27] Someone cryin'
[00:24.81] Something is said
[00:30.60] Someone cryin'
[00:34.17] Hey, hey, y aprovechame hoy
[00:36.48] Que manana me voy
[00:39.08] Y no se cuando vuelvo
[00:41.63] Si en tus ojos me pierdo
[00:44.32] Y aprovechame hoy
[00:46.67] Que manana me voy
[00:49.26] Y no se cuando vuelvo
[00:51.85] Si en tus ojos me pierdo
[00:54.56] Y nadie lo pidio
[00:56.91] Pero estamos aqui
[00:59.37] Yo no se si fue Dios, hey
[01:01.79] Pero creo que lo vi y
[01:04.76] Cuando me besaste, no se cuando llegaste
[01:08.15] Pero no quiero que te vayas
[01:10.24] Tu haces contraste con todo este desastre
[01:13.25] Que me toca vivir
[01:15.81] Eh, eh, eh, eh, eh
[01:19.18] La cura del miedo la tienes tu
[01:21.94] Veo todo claro aunque se fue la luz
[01:24.69] Hey, aprovechame hoy
[01:29.28]
[01:34.14] Hey, hey, y yo no quiero ver el mundo arder
[01:37.58] Pero algo tan bonito, no, no se puede perder
[01:40.51] El reloj nos quiere morder
[01:43.56] Pero en tus brazo' me voy a esconder, hey
[01:45.85] Pa que no me encuentren
[01:48.16] To' el mundo siempre esta pendiente
[01:50.22] Pero no saben lo que se siente
[01:52.25] Cruza conmigo antes que se rompa el puente
[01:56.13] Y que se joda el resto
[01:58.02] Quien dice lo que esta correcto?
[01:59.75] Si el amor nunca ha sido perfecto
[02:02.11] Ojala sea por siempre este momento
[02:05.10] Pero, si no, aprovechame hoy
[02:07.02] The sun in the storm
[02:11.03] Someone cryin'
[02:15.63] Something is said
[02:20.90] Someone cryin'
[02:28.09] Something is-
[02:38.70]
[02:56.28] The sun in the storm
[03:00.86] Someone cryin'
[03:05.81]
`),
  },
  {
    title: 'See You Again',
    artist: 'Tyler, The Creator',
    file: '/see-you-again.mp3',
    mood: 'love',
    accent: 'peach',
    lyrics: parseLyrics(`
[00:00.02] Okay, okay, okay, okay, okay, okay, o-
[00:03.07] You live in my dream state
[00:06.01] Relocate my fantasy
[00:09.05] I stay in reality
[00:12.18] You live in my dream state
[00:15.13] Any time I count sheep
[00:17.99] That's the only time we make up, make up
[00:20.95] You exist behind my eyelids, my eyelids
[00:24.06] Now I don't wanna wake up
[00:27.11] 20-20, 20-20 vision
[00:30.28] Cupid hit me, Cupid hit me with precision
[00:32.87] I wonder if you look both ways
[00:35.79] When you cross my mind
[00:39.41] I'm sick of, sick of, sick of, sick of chasing
[00:42.40] You're the one that's always running through my daydream
[00:45.82] I can only see your face when I close my eyes
[00:51.19] Can I get a kiss?
[00:53.56] And can you make it last forever?
[00:56.72] I said I'm 'bout to go to war
[00:59.83] And I don't know if I'ma see you again
[01:03.35] Can I get a kiss?
[01:05.80] And can you make it last forever?
[01:08.81] I said I'm 'bout to go to war
[01:11.95] And I don't know if I'ma see you again
[01:14.60] Ugh, switch it up
[01:15.84] I said, okay, okay, okay, okey-dokey, my infatuation
[01:19.43] Interrelatin' to another form of what you call it?
[01:22.57] Oh, yeah, oh, yeah, oh, yeah, I ain't met you, I've been lookin'
[01:25.11] Stop the waitin' 'fore I stop the chasin', like a alcoholic
[01:28.53] "You don't understand me," what the fuck do you mean?
[01:31.32] It's them rose-tinted cheeks, yeah, it's them dirt-colored eyes
[01:34.43] Sugar-honey iced tea, bumblebee on the scene
[01:37.31] Yeah, I'd give up my bakery to have a piece of your pie
[01:40.54] Ugh
[01:40.88] 20-20, 20-20 vision
[01:43.40] Cupid hit me, Cupid hit me with precision
[01:46.28] I wonder if you look both ways
[01:49.18] When you cross my mind, I said, I said
[01:52.95] I'm sick of, sick of, sick of, sick of chasing
[01:55.74] You're the one that's always running through my daydream, I
[01:59.09] I can only see your face when I close my eyes
[02:04.14] So
[02:04.51] Can I get a kiss?
[02:06.99] And can you make it last forever?
[02:10.05] I said I'm 'bout to go to war
[02:13.13] I don't know if I'ma see you again
[02:16.62] Can I get a kiss?
[02:19.24] And can you make it last forever?
[02:22.28] I said I'm 'bout to go to war
[02:25.35] And I don't know if I'ma see you again
[02:29.68] Okay, okay, okay, okay, okay, okay, okay, o-
[02:32.84] Okay, okay, okay, okay, okay, okay, okay, o-
[02:35.84] Okay, okay, okay, okay, okay, okay, okay, o-
[02:38.89] Okay, okay, okay, okay, o-
[02:40.69] One more time?
[02:41.65]
`),
  },
  {
    title: 'WHERE SHE GOES',
    artist: 'Bad Bunny',
    file: '/where-she-goes.mp3',
    mood: 'night',
    accent: 'silver',
    lyrics: parseLyrics(`
[00:12.22] Baby, dime la verdad
[00:15.43] Si te olvidaste de mi
[00:18.14] Yo se que fue una noche na ma'
[00:22.03] Que no se vuelve a repetir
[00:24.89] Tal ve' en ti quise encontrar
[00:29.29] Lo que en otra perdi
[00:31.89] Tu orgullo no me quiere hablar
[00:35.36] Entonces vamo' a competir
[00:38.26] A ver, ey
[00:39.74] No me gusta perder
[00:41.24] Dime que vamo' a hacer
[00:42.64] Me paso mirando el cel, wow
[00:45.02] No puede ser
[00:46.07] Aunque me tarde un poco, juro que vo'a responder
[00:49.18] Quisiera volverte a ver
[00:50.90] Quisiera volverte a ver encima de mi brincando
[00:55.34] Lo rica que te ves chingando
[00:58.60] No se que estamos esperando
[01:01.97] El orgullo nos esta ganando, ey
[01:05.66] Baby, dime la verdad
[01:08.77] Si te olvidaste de mi
[01:11.57] Yo se que fue una noche na mas
[01:15.43] Que no se vuelve a repetir
[01:18.10] Tal vez en ti quise encontrar, ey
[01:22.43] Lo que en otra perdi
[01:25.30] Tu orgullo no me quiere hablar
[01:28.62] Entonces vamo' a competir
[01:31.53] A ver, ey
[01:33.84] Uh, desde que nos vimos, pienso en como nos comimos, ey
[01:37.84] Despues dividimos, cada cual por su camino
[01:40.91] En la alfombra aun estan las manchas de vino
[01:43.86] Donde esta ese totito que lleva tiempo perdido?
[01:49.78] Si te digo que me gustas, que estas buena
[01:52.36] No lo tomes por cumplido
[01:56.59] Es que yo soy un bellaco
[01:58.67] Es que yo soy un atrevido, ey
[02:04.55] Y hace tiempo que quiero chingar contigo
[02:09.18] Mami, te vo'a dar
[02:10.94] Hasta que te duela la popola como a Glou
[02:14.32] Me gusta tu flow
[02:16.42] Tranquilita, tu siempre te roba' el show, ey
[02:19.48] Una perversa, le vo'a dar dembow
[02:23.07] Si se pone en cuatro, I go where she goes
[02:25.74] So, mami, dime, a ver
[02:28.66] I wanna feel that pussy again
[02:31.76] Tu tienes piquete y yo tambien
[02:34.94] Por poco pierdo y te envio un DM, ey
[02:38.80] Pa decirte la verdad
[02:42.16] Que no me he olvidao de ti
[02:44.81] Yo se que fue una noche na mas
[02:48.77] Que no se vuelve a repetir
[02:51.53] Tal vez en ti quise encontrar
[02:55.88] Lo que en otra perdi
[02:58.51] Tu orgullo no me quiere hablar
[03:01.94] Entonces vamo' a competir
[03:05.02] A ver, ey
[03:06.69]
`),
  },
];

export const songs = rawSongs.map((song) => ({
  ...song,
  sync: songSyncProfiles[song.title] ?? {},
  wordLyrics: song.wordLyrics ?? createWordLyrics(song.lyrics, songSyncProfiles[song.title]),
}));
