// Grounded AI Ear Anatomy Reaction Engine
// Explains in vivid, everyday UK plain English how EACH touched anatomical structure
// of the human ear (Pinna, Ear Canal, Earplug Zone, Eardrum, 3 Ossicles, Balance Canals,
// Cochlea & Hair Cells, Auditory Nerve) reacts under the currently selected hearing loss,
// earplug, or tinnitus state — with instant 0 ms physiology guides + optional on-device
// WebLLM streaming protected by our 3-layer medical-claim and technical-jargon guardrail.

import {
  MEDICAL_CLAIM_REGEX,
  buildSafeMedicalResponse,
  cleanExplanationText,
  isMedicalAdviceQuery,
} from './audio-explainer.mjs?v=5b4deaa6d1';
import { ANATOMY_PART_BY_ID, normalisePartId } from './ear-anatomy-geometry.mjs?v=5b4deaa6d1';

const TECHNICAL_JARGON_REGEX = /\b(?:\d+(?:\.\d+)?\s*(?:k?Hz|hertz|dB|decibels?)|kHz|decibels?|hertz|filterbank|dBFS)\b/i;

export const EFFECT_DISPLAY_LABELS = Object.freeze({
  original: 'Healthy Hearing (Unfiltered)',
  post_gig: 'Post-Gig Hearing Hangover (Temporary Muffling)',
  permanent_notch: 'Noise-Induced Hearing Loss (Permanent Notch)',
  severe_hf: 'Strong High-Pitch Hearing Loss',
  asymmetric: 'Uneven Hearing (One Ear Quieter)',
  foam_plugs: 'Cheap Foam Earplugs',
  musician_plugs: 'Filtered Musicians’ Earplugs (Even Volume Filter)',
});

// Rich, physiologically grounded plain-English reaction matrix: 8 parts × 7 states!
const PART_REACTIONS = Object.freeze({
  pinna: {
    role: 'Funnels sound waves from the room into your ear canal and shapes bright details so you can tell whether a sound is in front of, behind, or above you.',
    states: {
      original: {
        status: 'Healthy · Capturing full room direction',
        reaction: 'Your outer ear folds catch every shimmer of guitars, cymbals, and voices around you, adding tiny directional clues before guiding the sound smoothly into your ear canal.',
      },
      post_gig: {
        status: 'Unchanged · Still gathering full sound',
        reaction: 'Even during a post-gig hearing hangover, your outer ear cartilage is completely unharmed and still funnels crisp directional details into the canal — the bottleneck happens deeper inside the inner ear, which cannot pick up those delicate cues right now.',
      },
      permanent_notch: {
        status: 'Intact · Directional cues lost deeper inside',
        reaction: 'Your outer ear still collects the bright reflections that tell you where a friend is standing in a busy bar, yet because the inner ear’s crisp-sound sensors are worn away, it feels much harder to pinpoint voices in a crowd.',
      },
      severe_hf: {
        status: 'Intact · Spatial sparkle fades inside',
        reaction: 'The outer ear’s curved ridges still funnel every sound wave normally, while the inner ear misses the high-pitched directional clues that give live music its sense of open space.',
      },
      asymmetric: {
        status: 'Both outer ears intact · Left/right balance uneven inside',
        reaction: 'Both outer ears gather sound from left and right, yet standing right beside a venue speaker stack has left one inner ear duller than the other — pulling music and pub conversation off-centre.',
      },
      foam_plugs: {
        status: 'Open · Dense foam blocks treble ahead',
        reaction: 'Your outer ear still catches the live band’s energy, right up until the dense foam plug absorbs the bright vocal and cymbal detail before it can travel inward.',
      },
      musician_plugs: {
        status: 'Open · Feeding balanced acoustic filter',
        reaction: 'Your outer ear funnels the natural live sound straight into the musicians’ filter, preserving the band’s tone and spatial feel at a much safer level.',
      },
    },
  },

  canal: {
    role: 'Acts like a natural acoustic tunnel that carries sound to your eardrum and naturally amplifies the exact crisp speech and snare-drum tones our ears rely on most.',
    states: {
      original: {
        status: 'Open · Natural clarity boost',
        reaction: 'Because of its curved shape and length, your open ear canal naturally boosts crisp vocal consonants and bright snare hits on their way to the eardrum — helping speech cut through everyday noise.',
      },
      post_gig: {
        status: 'Overloaded at the gig · Resonance concentrated the blast',
        reaction: 'Here is why gigs hit speech clarity first: your open ear canal naturally amplifies bright mid-to-high sounds like a mini megaphone! At a loud concert, that extra boost concentrated intense energy onto one specific patch of your inner ear, leaving it temporarily exhausted.',
      },
      permanent_notch: {
        status: 'Open · Same resonance spot explains the classic gig notch',
        reaction: 'Sound still travels freely down the canal, which is why music still feels loud. Over repeated loud nights without plugs, the ear canal’s natural acoustic boost focused the heaviest wear onto the exact inner-ear zone that decodes crisp s, f, and t word sounds.',
      },
      severe_hf: {
        status: 'Open · Carrying full sound pressure',
        reaction: 'Waves still sweep cleanly down the S-shaped canal to the eardrum, meaning turning headphones right up still blasts full physical pressure down this tunnel even when treble sounds dull.',
      },
      asymmetric: {
        status: 'Open · Closer speaker side took heavier pressure',
        reaction: 'When one ear faces a loud stage monitor or club speaker stack, that side’s ear canal funnels far stronger sound waves inward than the sheltered ear on the other side of your head.',
      },
      foam_plugs: {
        status: 'Sealed with dense foam · Uneven muffling',
        reaction: 'Dense foam drinks up bright treble waves while heavy bass thumps still vibrate right past it — making vocals sound muffled and underwater inside the canal.',
      },
      musician_plugs: {
        status: 'Protected · Gentle, even wave heights',
        reaction: 'Inside the canal, the precision musicians’ filter calms down booming bass and piercing highs equally before they travel further inward — keeping the ear canal’s natural vocal clarity intact.',
      },
    },
  },

  earplug: {
    role: 'Shown just outside your outer ear to compare how cheap foam vs a tuned musicians’ earplug filter affects concert sound waves before they enter the ear.',
    states: {
      original: {
        status: 'No earplug active · Safe in quiet rooms, risky at gigs',
        reaction: 'No earplug filter is active in front of the ear right now. Everyday conversation volumes are completely safe bare, while loud concert speakers send full, unfiltered sound waves straight inward.',
      },
      post_gig: {
        status: 'Unprotected at the gig · Why the hangover happened',
        reaction: 'Without an earplug calming incoming waves outside the ear, hours of intense concert pressure swept straight inward and fatigued your inner-ear hair cells. Quiet rest lets temporary muffling settle, and using filtered earplugs next time skips the hangover.',
      },
      permanent_notch: {
        status: 'Crucial for protecting your remaining clarity',
        reaction: 'Once inner-ear hair cells are permanently lost, nothing can regrow them — making filtered musicians’ earplugs at future gigs the smartest way to protect every bit of musical clarity you still have.',
      },
      severe_hf: {
        status: 'Essential shield for remaining hair cells',
        reaction: 'Using filtered earplugs in loud venues calms incoming sound pressure outside the ear so your remaining inner-ear sensors stay protected while you still feel the beat.',
      },
      asymmetric: {
        status: 'Protects both ears equally near speaker stacks',
        reaction: 'Filtered earplugs cushion incoming waves on both sides evenly, even when you end up standing right beside a loud bar speaker on one side.',
      },
      foam_plugs: {
        status: 'Cheap foam active · Protects ears, dulls the music',
        reaction: 'Dense yellow foam blocks bright guitar and vocal sparkle far more than heavy bass, making bands sound muddy and underwater — which is why gig-goers often pull cheap foam plugs out.',
      },
      musician_plugs: {
        status: 'Musicians’ plug active · Safe AND crystal clear',
        reaction: 'Positioned right outside the ear, the tuned musicians’ acoustic filter lowers deep bass, warm vocals, and shimmering cymbals by the exact same gentle amount before waves enter — like turning down a master studio fader!',
      },
    },
  },

  eardrum: {
    role: 'A thin, pearly cone-shaped membrane at the end of the ear canal that turns airborne sound waves into tiny mechanical vibrations.',
    states: {
      original: {
        status: 'Vibrating cleanly across bass and treble',
        reaction: 'Your cone-shaped eardrum flexes smoothly with slow, deep drum beats and quivers rapidly with delicate cymbal shimmer and vocal breaths, passing every nuance onto the middle-ear bones.',
      },
      post_gig: {
        status: 'Still flexing normally · Why bass still feels loud!',
        reaction: 'Notice how the eardrum is still flexing strongly! Typical post-gig muffling is NOT a stretched eardrum — your eardrum still catches the full punch of kick drums and bass guitars, which is why turning your volume up makes bass feel booming.',
      },
      permanent_notch: {
        status: 'Mechanically intact · Passing vibrations faithfully',
        reaction: 'Even with permanent noise-induced hearing loss, the eardrum itself usually vibrates just as well as ever. It faithfully passes both bass and crisp word vibrations inward — the breakdown happens later inside the snail-shaped cochlea.',
      },
      severe_hf: {
        status: 'Intact · Cranking headphone volume slams this drum',
        reaction: 'Because your eardrum still receives 100% of the physical push from headphones, cranking volume to chase missing treble makes this membrane thump uncomfortably hard on loud beats.',
      },
      asymmetric: {
        status: 'Both eardrums flexing · Inner-ear sensitivity differs',
        reaction: 'Both left and right eardrums vibrate cleanly with the music; the uneven balance comes from tired or damaged hair cells deeper inside one cochlea.',
      },
      foam_plugs: {
        status: 'Receiving mostly low-end thump',
        reaction: 'Behind a cheap foam plug, rapid high-pitched ripples barely reach the eardrum, so the membrane mostly rocks back and forth to muffled bass and low vocals.',
      },
      musician_plugs: {
        status: 'Gentle, balanced excursion',
        reaction: 'Behind the musicians’ filter, the eardrum vibrates with the exact same crisp musical shape as bare ears — just with smaller, safer swings that never overload the inner ear.',
      },
    },
  },

  ossicles: {
    role: 'The three smallest bones in the human body — the hammer (malleus), anvil (incus), and stirrup (stapes) — forming a precision lever bridge that pushes fluid waves into the inner ear.',
    states: {
      original: {
        status: 'Crisp lever transfer into the Oval Window',
        reaction: 'As the eardrum moves, the hammer rocks the anvil, which nudges the tiny stirrup footplate in and out of the inner ear’s oval window — matching air vibrations cleanly to inner-ear fluid.',
      },
      post_gig: {
        status: 'Tiny reflex muscle tired out during sustained gig noise',
        reaction: 'Tiny middle-ear muscles try to stiffen this bone chain during sudden bangs, yet non-stop club and concert music quickly fatigues that natural reflex — allowing heavy vibrations to keep piston-driving the inner-ear fluid.',
      },
      permanent_notch: {
        status: 'Still driving full bass energy into the cochlea',
        reaction: 'All three tiny bones remain intact and keep pumping full-strength drum and vowel vibrations through the oval window, explaining why everyday sounds still feel loud even when words sound blurry.',
      },
      severe_hf: {
        status: 'Intact bone bridge · Keep listening levels comfortable',
        reaction: 'Because these three bones still transmit physical sound force efficiently into the inner ear, keeping headphone volume steady protects your remaining cochlear hair cells from excessive fluid slams.',
      },
      asymmetric: {
        status: 'Bone levers intact · Asymmetric cochlear response',
        reaction: 'Both middle-ear bone chains pivot normally; the quieter side stems from sensory hair-cell wear beyond the stirrup’s oval window.',
      },
      foam_plugs: {
        status: 'Rocking slowly on bass-heavy waves',
        reaction: 'With bright overtones soaked up by the cheap foam plug, the hammer, anvil, and stirrup mostly rock on slower, heavier bass rhythms.',
      },
      musician_plugs: {
        status: 'Protected · Smooth, gentle stirrup motion',
        reaction: 'With sound pressure tamed evenly before the eardrum, the stirrup footplate glides gently at the oval window — delivering every musical detail without hammering the cochlear fluid.',
      },
    },
  },

  vestibular: {
    role: 'Three fluid-filled semicircular loops set at right angles plus the vestibule chamber — your inner ear’s gyroscope for head motion and balance, sharing fluid walls with the cochlea.',
    states: {
      original: {
        status: 'Steady · Sensing balance independently of music',
        reaction: 'Right beside the cochlea, these three fluid loops track every nod and turn of your head while the neighbouring snail-shell cochlea handles music and speech.',
      },
      post_gig: {
        status: 'Usually spared · Connected to the same inner-ear fluid space',
        reaction: 'Because these balance loops sit right next door to the cochlea inside the same tiny bony labyrinth, extremely booming club bass can occasionally feel disorienting, though a typical hearing hangover mainly fatigues the cochlea’s sound hair cells.',
      },
      permanent_notch: {
        status: 'Balance loops intact · Noise wear targets cochlear hair cells',
        reaction: 'Loud music travels directly past the oval window into the cochlea’s sound spiral rather than circulating strongly through these balance loops — so concert noise wears down hearing clarity while balance stays normal.',
      },
      severe_hf: {
        status: 'Balance steady · Shared inner-ear sanctuary',
        reaction: 'These three balance arches remind us how delicate and compact the inner ear is — housing both your sense of balance and irreplaceable sound sensors inside a space smaller than a marble.',
      },
      asymmetric: {
        status: 'Balance steady · Spatial sound cues rely on both cochleas',
        reaction: 'While your balance canals keep you steady on your feet, uneven cochlear hearing between left and right can make spinning around to spot who called your name feel trickier.',
      },
      foam_plugs: {
        status: 'Calm inner-ear fluid pressure',
        reaction: 'Cutting peak concert pressure keeps intense fluid shockwaves away from the inner-ear labyrinth, even though the foam dulls the music.',
      },
      musician_plugs: {
        status: 'Calm & comfortable all night',
        reaction: 'Filtered musicians’ plugs tame overwhelming sub-bass slams at festivals and clubs while letting you move, dance, and chat naturally.',
      },
    },
  },

  cochlea: {
    role: 'A fluid-filled snail shell lined with thousands of microscopic hair cells — stiff outer turns near the entrance catch crisp cymbals and s/t consonants, while the deep centre tip catches warm bass.',
    states: {
      original: {
        status: 'All hair cells upright · Full sparkle + deep bass',
        reaction: 'Watch the glowing hair-cell bundles along the cutaway spiral: front outer bundles dance to crisp hi-hats and sharp word edges (s, f, th, t), while deep centre bundles bounce to bass guitar and kick drums!',
      },
      post_gig: {
        status: 'Amber fatigue · High-pitch hair cells bent & exhausted!',
        reaction: 'Look at the amber drooping bundles in the outer turn! Hours of loud gig sound bent and exhausted the delicate hair cells that catch cymbals and crisp vocal consonants, while the deep bass hair cells at the centre tip stayed strong — making music sound muffled.',
      },
      permanent_notch: {
        status: 'Red loss zone · Noise-notch hair cells permanently gone',
        reaction: 'See the flattened red zone a third of the way around the spiral? Repeated loud exposure permanently destroyed those sensitive hair cells. Humans cannot regrow inner-ear hair cells: deep bass cells still fire at full volume, yet turning speakers up cannot bring back lost consonant clarity.',
      },
      severe_hf: {
        status: 'Widespread outer-turn loss · Only deep bass apex active',
        reaction: 'Across the entire front and middle turns of the snail shell, hair cells have gone dark, leaving only the deep centre bass cells working — which also widens the ear’s tuning so voices and background music smear together.',
      },
      asymmetric: {
        status: 'One cochlea worn down more than the other',
        reaction: 'Hair cells in the more exposed ear have lost sensitivity in the crisp vocal turns, making headphones sound lopsided and making noisy restaurants or pubs much more tiring.',
      },
      foam_plugs: {
        status: 'Hair cells safe · Starved of bright musical detail',
        reaction: 'Every hair cell stays healthy and upright, yet because the cheap foam plug stripped out the high notes, the front sparkle hair cells barely receive anything to dance to.',
      },
      musician_plugs: {
        status: 'Every hair cell healthy, upright & dancing evenly!',
        reaction: 'Because the musicians’ filter tamed the loud gig evenly, both the front cymbal/vocal hair cells and the deep bass hair cells dance safely within their comfort zone — zero hangover tomorrow!',
      },
    },
  },

  nerve: {
    role: 'Bundles thousands of delicate nerve fibres from the cochlea to carry split-second musical timing and speech patterns up to your brain.',
    states: {
      original: {
        status: 'Clean, synchronised neural pulses to the brain',
        reaction: 'Smooth blue nerve pulses stream steadily toward your brain, locking onto the exact split-second timing of voices so you can effortlessly follow a friend’s story in a lively café.',
      },
      post_gig: {
        status: 'Overworked synapses · Blurry speech in noisy bars',
        reaction: 'Loud exposure stresses the tiny ribbon connections between hair cells and this nerve ("hidden hearing loss"), scrambling the split-second timing your brain needs to pick one voice out from pub chatter.',
      },
      permanent_notch: {
        status: 'Missing consonant signals · Brain has to guess words',
        reaction: 'Because the damaged cochlear zone sends almost no nerve signals for sharp s, f, t, and k sounds, your brain receives incomplete word puzzles — working overtime to guess lyrics and conversation.',
      },
      severe_hf: {
        status: 'Heavily reduced high-pitch nerve fibres',
        reaction: 'Only low-pitch nerve fibres are firing strongly, forcing your brain to rely heavily on lip-reading and context whenever there is background noise.',
      },
      asymmetric: {
        status: 'Uneven left/right nerve streams',
        reaction: 'Your brain compares split-second differences between left and right auditory nerves to locate sounds in 3D space — when one nerve stream is weaker, busy rooms feel much harder to navigate.',
      },
      foam_plugs: {
        status: 'Protected · Sending a bass-heavy, muffled stream',
        reaction: 'The nerve connections stay completely safe from concert overload, though the brain receives a duller, bass-heavy version of the live band.',
      },
      musician_plugs: {
        status: 'Protected · Crisp, stress-free nerve signalling',
        reaction: 'Nerve synapses stay completely protected from gig stress while carrying clear, natural vocal and instrument detail to your brain all night.',
      },
    },
  },
});

function buildTinnitusAddon(partId, tinnitus) {
  if (tinnitus !== 'ringing' && tinnitus !== 'hiss') return '';
  const soundWord = tinnitus === 'ringing' ? 'high-pitched ringing' : 'rushing hiss';
  if (partId === 'nerve') {
    return `\n\nActive ${tinnitus} here: When tired or missing hair cells send fewer real sound signals along this auditory nerve, your brain’s hearing pathways turn up their own internal sensitivity — sparking spontaneous phantom ${soundWord} signals even in a dead-quiet room.`;
  }
  if (partId === 'cochlea') {
    return `\n\nWhy ${tinnitus} starts here: When outer hair cells in this spiral are fatigued or missing, that quiet gap prompts the connected nerve pathways to fire spontaneous ${soundWord} on their own, standing out sharpest when the music fades.`;
  }
  return `\n\nWith ${tinnitus} active: Notice no physical ${soundWord} is entering through this structure — tinnitus is generated internally along the cochlear nerve and brain pathways when inner-ear hair cells are stressed, which is why covering your ears does not block it.`;
}

export function getInstantEarPartExplanation(partId = 'cochlea', effectKey = 'original', tinnitus = 'off') {
  const cleanPart = normalisePartId(partId);
  const partMeta = ANATOMY_PART_BY_ID[cleanPart];
  const entry = PART_REACTIONS[cleanPart] ?? PART_REACTIONS.cochlea;
  const cleanEffect = entry.states[effectKey] ? effectKey : 'original';
  const stateInfo = entry.states[cleanEffect];
  const tinAddon = buildTinnitusAddon(cleanPart, tinnitus);

  return {
    partId: cleanPart,
    partIndex: partMeta.index,
    partRegion: partMeta.region,
    partTitle: partMeta.title,
    partLatin: partMeta.latin,
    partIcon: partMeta.icon,
    partAccent: partMeta.accent,
    effectKey: cleanEffect,
    effectLabel: EFFECT_DISPLAY_LABELS[cleanEffect] || EFFECT_DISPLAY_LABELS.original,
    statusBadge: stateInfo.status,
    roleSummary: entry.role,
    reactionText: `${stateInfo.reaction}${tinAddon}`,
    fullMessage: `${partMeta.title} — ${entry.role}\n\n${stateInfo.reaction}${tinAddon}`,
  };
}

export function getPartStarterQuestions(partId = 'cochlea', tinnitus = 'off') {
  const cleanPart = normalisePartId(partId);
  const byPart = {
    pinna: [
      'How does the outer ear help me locate voices?',
      'Does loud music damage the outer ear?',
      'Why do busy bars feel confusing with hearing loss?',
    ],
    canal: [
      'Why does the ear canal make gigs hit speech clarity first?',
      'Why doesn’t turning volume up fix muffling?',
      'Where do earplugs sit inside the ear canal?',
    ],
    earplug: [
      'Why do musicians’ earplugs sound clearer than cheap foam?',
      'Will earplugs stop me enjoying live music?',
      'Can earplugs prevent a post-gig hearing hangover?',
    ],
    eardrum: [
      'Is post-gig muffling caused by the eardrum or inner ear?',
      'Why does bass still boom on the eardrum?',
      'What happens to the eardrum with filtered earplugs?',
    ],
    ossicles: [
      'How do the 3 tiny bones pass sound inward?',
      'Why can’t our ear muscles block a whole loud concert?',
      'Why do drums still hit hard when treble is lost?',
    ],
    vestibular: [
      'Why are balance canals attached to the hearing snail?',
      'Does concert noise affect balance or mainly cochlear hair cells?',
      'Why is the inner ear filled with fluid?',
    ],
    cochlea: [
      'Why can’t damaged inner-ear hair cells grow back?',
      'Why do cymbals and s/t words fade while bass stays loud?',
      'What happens inside the cochlea during a hearing hangover?',
    ],
    nerve: [
      'Why does tinnitus sound louder in a quiet room?',
      'How does nerve stress blur voices in a noisy pub?',
      'Why doesn’t covering your ears stop ringing?',
    ],
  };
  const base = [...(byPart[cleanPart] || byPart.cochlea)];
  if ((tinnitus === 'ringing' || tinnitus === 'hiss') && cleanPart !== 'nerve') {
    base[2] = `Where is the ${tinnitus} sound actually coming from in the ear?`;
  }
  return base;
}

export function answerEarPartQuestionInstant({
  partId = 'cochlea',
  effectKey = 'original',
  tinnitus = 'off',
  question = '',
} = {}) {
  const q = String(question || '').trim();
  if (isMedicalAdviceQuery(q)) {
    return buildSafeMedicalResponse(null);
  }
  const base = getInstantEarPartExplanation(partId, effectKey, tinnitus);
  const lower = q.toLowerCase();

  if (/locate|direction|front|behind|above|pinna|outer\s*ear.*voice/.test(lower)) {
    return `The curved folds of your outer ear (the pinna and concha bowl) act like a personal acoustic satellite dish. As voices and instruments bounce off those ridges, they add tiny high-pitched tonal clues that tell your brain whether someone is speaking in front of you, behind you, or across a crowded bar.\n\nUnder ${base.effectLabel}, your outer ear still shapes those clues normally — yet if the inner ear’s crisp high-note hair cells are fatigued or worn down, your brain never receives those fine directional edges, making busy venues feel confusing.`;
  }
  if (/damage.*outer\s*ear|outer\s*ear.*damage|hurt.*pinna/.test(lower)) {
    return `No — loud concert music does not damage the outer ear cartilage or skin at all. Sound waves sweep harmlessly past the pinna and down the ear canal; the actual wear and tear happens deep inside the fluid-filled cochlea, where microscopic hair cells get overworked by intense vibrations.`;
  }
  if (/why.*ear\s*canal.*speech|canal.*make.*gigs|megaphone|resonance/.test(lower)) {
    return `Because of its 2.5 cm S-curved tube shape, the human ear canal naturally resonates and boosts the exact upper-mid and treble range where crisp speech consonants (s, f, t, k) and snare drums live. That natural acoustic boost is brilliant for everyday conversation, but at a loud gig without earplugs it concentrates extra sound pressure onto the exact cochlear turn that decodes clear words.`;
  }
  if (/where.*earplugs?\s*sit|sit.*inside.*canal|how.*insert/.test(lower)) {
    return `In real life, an earplug seals gently inside the outer entrance of the ear canal (shown just outside the pinna in this 3D cutaway so you can see the incoming sound waves clearly). Sitting right at the canal entrance lets a filtered musicians’ plug calm intense sound waves before the ear canal’s natural resonance can amplify them onto your eardrum and inner ear.`;
  }
  if (/eardrum\s*or\s*inner\s*ear|stretched\s*eardrum|is\s*post-gig\s*muffling\s*caused/.test(lower)) {
    return `Post-gig muffling and ringing are caused by overworked sensory hair cells inside the inner ear (the cochlea), not by a stretched or damaged eardrum. Your eardrum and middle-ear bones still vibrate at full strength on kick drums and basslines, while the exhausted inner-ear hair cells temporarily struggle to pass crisp vocals and cymbals to your brain.`;
  }
  if (/3\s*tiny\s*bones|three.*bones|pass\s*sound\s*inward|hammer|anvil|stirrup|ossicle/.test(lower)) {
    return `Because the inner ear is filled with liquid rather than air, airborne sound waves would mostly bounce off it without help. The hammer (malleus), anvil (incus), and stirrup (stapes) form a microscopic mechanical lever bridge from the eardrum to the oval window, concentrating gentle air vibrations into clean fluid waves inside the cochlea.`;
  }
  if (/ear\s*muscles|reflex|block\s*a\s*whole\s*loud\s*concert/.test(lower)) {
    return `A tiny middle-ear muscle (the stapedius) can briefly stiffen the stirrup bone when a sudden loud bang occurs. However, that reflex mainly dampens low-pitched rumble, takes a split second to react, and quickly fatigues during non-stop loud club or concert music — so it cannot shield your inner ear across a whole gig.`;
  }
  if (/balance\s*canals\s*attached|why.*balance|dizzy|vestibular|filled\s*with\s*fluid/.test(lower)) {
    return `Your three semicircular balance loops and your snail-shaped cochlea are carved out of the exact same miniature bony labyrinth and share connected fluid chambers. The cochlea uses fluid waves to bend microscopic sound hair cells along its spiral, while the three orthogonal loops use fluid inertia to sense head rotation — which is why concert noise targets cochlear hearing clarity while leaving balance steady.`;
  }
  if (/grow\s*back|regrow|permanent|recover|temporary|hangover/.test(lower)) {
    return `Inside the human cochlea, we are born with a fixed set of delicate sensory hair cells — unlike birds or reptiles, human inner-ear hair cells cannot regrow once they are destroyed. After a single loud night out ("hearing hangover"), bent hair-cell tips often recover with quiet rest, whereas repeated unprotected loud gigs wear them away for good.\n\nRight now under ${base.effectLabel}, ${base.reactionText.split('\n\n')[0]}`;
  }
  if (/foam|musician|filter|plug|enjoying\s*live\s*music/.test(lower)) {
    return `Cheap foam plugs seal the ear with dense sponge that soaks up crisp vocal and cymbal detail while letting heavy bass rumble through, making live music sound dull and underwater. Filtered musicians’ earplugs use a tiny tuned acoustic channel inside a soft silicone seal so deep bass, warm vocals, and bright cymbals step down evenly together — keeping the band crystal clear while shielding your cochlear hair cells.`;
  }
  if (/tinnitus|ring|hiss|quiet|silence|cover|coming\s*from/.test(lower)) {
    return `Tinnitus ringing or hiss does not come from outside air vibrating your outer ear or eardrum — which is why putting hands over your ears never blocks it. When inner-ear hair cells are fatigued or missing after loud sound, the auditory nerve and brain pathways turn up their own internal "gain" searching for the missing signal, creating phantom ringing or hiss that stands out sharpest once the room goes quiet.`;
  }
  if (/bass|volume|turn.*up|loud|boom|drums\s*still\s*hit|cymbal|hi-hat|treble|sparkle|fade|dull|muffle/.test(lower)) {
    return `Every sound wave entering the inner ear has to travel past the stiff entrance (base) of the cochlea first before reaching the flexible tip (apex). Because those front entrance hair cells are tuned to high notes — like shimmering cymbals, hi-hats, guitar pick attack, and crisp s, f, and t word edges — they take the heaviest mechanical stress at every gig and wear out first, while the deep bass hair cells at the protected tip keep firing at full strength.`;
  }
  if (/pub|bar|crowd|speech|voice|word|blur|mumble|nerve\s*stress/.test(lower)) {
    return `Vowels and background bar chatter sit in warmer, lower notes that still come through plenty loud, whereas telling words apart ("sat" vs "fat" vs "cat") depends on tiny, crisp consonant sounds picked up by the outer cochlear turn and carried by fast auditory-nerve fibres. When those sensors are tired or damaged, speech sounds loud enough to hear someone talking yet blurs into surrounding pub noise.`;
  }
  if (/how\s*long|last|tomorrow|morning|sleep|rest|hours|days/.test(lower)) {
    return `After a single loud gig, temporary muffling or ringing ("hearing hangover") means your outer hair cells and nerve connections were overworked. Quiet rest away from loud speakers gives exhausted hair cells their best chance to settle, though repeated loud nights build up permanent wear — check RNID’s guide or free 3-minute online hearing check if changes linger.`;
  }
  if (/zoom|look|colour|color|red|amber|green|spark|glow|see/.test(lower)) {
    return `When you zoom into ${base.partTitle}, green/teal highlights show healthy, responsive sensors, warm amber marks temporarily fatigued hair cells after a loud gig, and coral-red marks permanently flattened hair cells in the classic noise-notch region. Along the auditory nerve, golden or violet pulses illustrate spontaneous internal tinnitus firing.`;
  }
  if (/safe|protect|gig|concert|festival|club|break|headphone|earbud/.test(lower)) {
    return `Three habits protect ${base.partTitle} without spoiling a night out: slip in filtered musicians’ earplugs so music stays clear at a gentler level, step a couple of metres back from main speaker stacks, and take short 5-minute chill-out breaks so your inner-ear hair cells can catch their breath.`;
  }
  if (/bone|smallest|drum|snail/.test(lower)) {
    return buildDeepDivePhysiologySummary(partId, effectKey, tinnitus);
  }

  return buildDeepDivePhysiologySummary(partId, effectKey, tinnitus);
}

const DEEP_DIVE_MECHANISMS = Object.freeze({
  pinna: 'The pinna’s spiral helix and concha bowl act as a passive directional filter: sound waves arriving from the front, side, or behind bounce off these cartilage folds with micro-delays that colour high notes and let your brain pinpoint a friend’s voice in 3D space.',
  canal: 'Because the 2.5 cm S-curved ear canal is closed at one end by the eardrum, it acts like a natural organ pipe that amplifies crisp upper-mid speech and snare tones — explaining why loud concerts concentrate their heaviest physical energy onto the exact inner-ear zone that decodes clear words.',
  earplug: 'Conventional foam plugs act like a heavy acoustic blanket that absorbs short, high-pitched sound waves far more than long bass waves. By contrast, a filtered musicians’ earplug pairs a tuned acoustic duct with a small resonating diaphragm so bass, vocals, and cymbals step down by the same gentle amount.',
  eardrum: 'Only about a tenth of a millimetre thick, the cone-shaped tympanic membrane is woven from radial and circular collagen fibres so it can flex simultaneously to slow sub-bass waves and rapid cymbal transients without ringing on its own.',
  ossicles: 'Suspended by tiny ligaments inside an air-filled cavity, the malleus, incus, and stapes multiply force while focusing vibrations from the wide eardrum onto the tiny oval window — overcoming the impedance barrier between outside air and cochlear fluid.',
  vestibular: 'Carved into the temporal bone alongside the cochlea, the three semicircular canals and otolith organs share the same delicate membranous fluid system, illustrating how the entire hearing and balance apparatus fits inside a space the size of a blueberry.',
  cochlea: 'Along the snail-shaped basilar membrane, outer hair cells act as living biological amplifiers that sharpen frequency tuning and boost quiet details by dozens of times, while inner hair cells convert those vibrations into electrical nerve signals.',
  nerve: 'Around 30,000 spiral ganglion nerve fibres fire phase-locked electrical pulses with sub-millisecond precision. High-threshold ribbon synapses are among the first structures stressed by loud gigs, making speech-in-noise harder even before a standard chart changes.',
});

export function buildDeepDivePhysiologySummary(partId = 'cochlea', effectKey = 'original', tinnitus = 'off') {
  const cleanPart = normalisePartId(partId);
  const info = getInstantEarPartExplanation(cleanPart, effectKey, tinnitus);
  const mech = DEEP_DIVE_MECHANISMS[cleanPart] || DEEP_DIVE_MECHANISMS.cochlea;
  const protectTip = effectKey === 'musician_plugs'
    ? 'With filtered musicians’ earplugs in place, sound waves arrive evenly tamed so you hear every vocal and cymbal nuance without post-gig fatigue.'
    : effectKey === 'foam_plugs'
      ? 'Swapping cheap foam for filtered musicians’ earplugs keeps the same ear protection while restoring natural vocal and guitar sparkle.'
      : 'Filtered musicians’ earplugs and short quiet breaks at gigs shield delicate cochlear hair cells before temporary fatigue turns permanent.';
  return `${info.partTitle} (${info.partLatin}) — Deep-Dive\n\nAcoustic & physiological mechanism: ${mech}\n\nWhat happens under ${info.effectLabel}: ${info.reactionText}\n\nTakeaway for live music: ${protectTip}`;
}

export function buildEarAnatomyAiPrompt({
  partId = 'cochlea',
  effectKey = 'original',
  tinnitus = 'off',
  userQuestion = '',
} = {}) {
  const info = getInstantEarPartExplanation(partId, effectKey, tinnitus);
  const trimmedQ = String(userQuestion || '').trim();

  const system = [
    'You are a warm, engaging interactive 3D human ear anatomy educator for the UK charity RNID ("Don’t Lose the Music").',
    'PLAIN-ENGLISH & SAFETY RULES:',
    '1. Write 2 short, vivid plain-text paragraphs (75 to 125 words total). NEVER use Markdown headings (#), bullet lists, or technical audio units.',
    '2. STRICTLY FORBIDDEN: Never write Hz, kHz, decibels, or dB, and NEVER give medical advice, personal diagnoses, cures, medications, or claims about the user’s own ears.',
    '3. Directly explain how the exact touched part of the human ear works and how it is reacting right now under the active hearing-loss, earplug, or tinnitus state in everyday musical terms (drums, bass, vocals, cymbals, noisy pubs, filtered earplugs).',
  ].join('\n');

  const user = [
    `TOUCHED 3D EAR PART: ${info.partTitle} (${info.partLatin})`,
    `WHAT THIS PART NORMALLY DOES: ${info.roleSummary}`,
    `ACTIVE SOUND / HEARING STATE: ${info.effectLabel}${tinnitus !== 'off' ? ` + ${tinnitus} tinnitus` : ''}`,
    `VERIFIED PHYSIOLOGICAL REACTION: ${info.reactionText.replace(/\s+/g, ' ').trim()}`,
    '',
    trimmedQ
      ? `Visitor question while touching ${info.partTitle}: "${trimmedQ}"\nAnswer warmly in 2 short plain-English paragraphs (no Hz, no kHz, no dB, no bullets, no medical advice).`
      : `Explain warmly in 2 short plain-English paragraphs (no Hz, no kHz, no dB, no bullets, no medical advice) what the visitor just touched on the 3D ear and how this structure reacts under ${info.effectLabel}.`,
  ].join('\n');

  return {
    system,
    user,
    info,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  };
}

export function sanitizeAnatomyLlmText(rawText = '') {
  let text = cleanExplanationText(rawText)
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\b\d+(?:\.\d+)?\s*kHz\b/gi, 'high-pitched notes')
    .replace(/\b\d+(?:\.\d+)?\s*(?:Hz|hertz)\b/gi, 'musical tones')
    .replace(/[−-]?\d+(?:\.\d+)?\s*(?:dB|decibels?)\b/gi, 'gentle volume')
    .replace(/\b(?:kHz|Hz|hertz)\b/gi, 'pitch')
    .replace(/\b(?:dB|decibels?|dBFS)\b/gi, 'volume')
    .replace(/\bfilterbank\b/gi, 'inner-ear filter')
    .trim();
  if (text && !/[.!?]["')\]]*$/.test(text)) {
    text = `${text}.`;
  }
  return text;
}

export function validateAnatomyAiOutput(rawText = '') {
  const cleaned = cleanExplanationText(rawText);
  if (!cleaned) return { valid: false, reason: 'empty', cleaned };
  if (TECHNICAL_JARGON_REGEX.test(rawText) || TECHNICAL_JARGON_REGEX.test(cleaned)) {
    return { valid: false, reason: 'technical_jargon', cleaned };
  }
  if (MEDICAL_CLAIM_REGEX.test(rawText) || MEDICAL_CLAIM_REGEX.test(cleaned)) {
    return { valid: false, reason: 'medical_claim', cleaned };
  }
  if ((cleaned.match(/^\s*[-*•]\s+/gm) || []).length >= 3) {
    return { valid: false, reason: 'bullet_list', cleaned };
  }
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 12) return { valid: false, reason: 'too_short', cleaned };
  if (!/[.!?]["')\]]*$/.test(cleaned)) return { valid: false, reason: 'incomplete', cleaned };
  return { valid: true, reason: 'ok', cleaned };
}

export async function generateEarPartAiResponse({
  llmClient = null,
  partId = 'cochlea',
  effectKey = 'original',
  tinnitus = 'off',
  userQuestion = '',
  useModel = false,
  signal,
  onToken,
} = {}) {
  if (isMedicalAdviceQuery(userQuestion)) {
    const safe = buildSafeMedicalResponse(null);
    onToken?.(safe);
    return { text: safe, source: 'safety_guardrail' };
  }

  const instantFallback = userQuestion
    ? answerEarPartQuestionInstant({ partId, effectKey, tinnitus, question: userQuestion })
    : (useModel
        ? buildDeepDivePhysiologySummary(partId, effectKey, tinnitus)
        : getInstantEarPartExplanation(partId, effectKey, tinnitus).fullMessage);

  const modelReady = Boolean(llmClient && llmClient.isSupported?.() && (useModel || llmClient.getLoadedModel?.()));
  if (!modelReady) {
    onToken?.(instantFallback);
    return { text: instantFallback, source: 'instant_physiology' };
  }

  const prompt = buildEarAnatomyAiPrompt({ partId, effectKey, tinnitus, userQuestion });
  // Use custom low-temperature chat stream if exposed, else route via client fallback
  let streamedRaw = '';
  try {
    await llmClient.preload?.();
    if (signal?.aborted) return { text: '', source: 'aborted', aborted: true };
    const res = await llmClient.generateCustomAnatomy?.({
      messages: prompt.messages,
      signal,
      onToken: (partial) => {
        streamedRaw = partial;
        if (!MEDICAL_CLAIM_REGEX.test(partial)) {
          const cleanedPartial = sanitizeAnatomyLlmText(partial);
          if (cleanedPartial) {
            onToken?.(cleanedPartial);
          }
        }
      },
    });
    if (res?.aborted || signal?.aborted) {
      return { text: sanitizeAnatomyLlmText(streamedRaw), source: 'aborted', aborted: true };
    }
    const candidateRaw = res?.text || streamedRaw;
    if (candidateRaw && !MEDICAL_CLAIM_REGEX.test(candidateRaw)) {
      const sanitized = sanitizeAnatomyLlmText(candidateRaw);
      const v = validateAnatomyAiOutput(sanitized);
      if (v.valid || sanitized.split(/\s+/).filter(Boolean).length >= 8) {
        onToken?.(sanitized);
        return { text: sanitized, source: 'webllm' };
      }
    }
  } catch {
    // Graceful fallback to verified physiological answer below
  }

  onToken?.(instantFallback);
  return { text: instantFallback, source: 'instant_physiology' };
}
