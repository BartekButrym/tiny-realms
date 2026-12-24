import { BRIDGE_COINS, BRIDGE_TIMBER, REST_COST } from '@tiny-realms/engine';
import { script } from '../script';
import { labels } from './labels';

const bridgeCoins = labels.coins(BRIDGE_COINS);
const bedPrice = labels.coins(REST_COST.inn);

/**
 * The words of the static conversations; when they are said is decided in `game/dialogue`. A `script`
 * is several lines of one speaker. What is said once something is done goes by the approach that
 * worked.
 */
export const conversations = {
  /** Replies that several conversations end with. */
  replies: {
    maybeLater: 'Maybe later.',
    notYet: 'Not just yet.',
    onMyWay: 'I am on my way.',
    farewell: 'Farewell.',
    walkAway: 'Walk away.',
    backAway: 'Back away.',
    stepBack: 'Step back.',
    seeYouAtInn: 'See you at the inn.',
    letUsGo: 'Let us go.',
  },

  amulet: {
    offer: script(
      'Greetings, traveller. Few wander this deep into the forest.',
      'On my last patrol I lost my family amulet. The last time I had it was by the old ruins, at the end of the path.',
      'If you go that way, be careful. A goblin has been prowling there for days.',
    ),
    accept: 'I will help you find the amulet.',
    active:
      'Thank you, traveller. The amulet must be somewhere by the old ruins, at the end of the path. Watch out for the goblin.',
    ready: 'Is that… my amulet? I cannot believe you found it!',
    turnIn: 'Here is your amulet.',
    completed:
      'Thank you once again. Take these coins, you have earned them. The forest feels brighter today.',
    bridgeNews: 'And the old bridge is mended, they say. I can patrol the far bank again.',
  },
  goblin: {
    down: 'The goblin lies still among the stones of the ruins.',
    persuade: 'Try to persuade the goblin to give the amulet back.',
    steal: 'Try to take the amulet unseen.',
    attack: 'Attack the goblin.',
    /** Without the amulet, by how it feels about the hero. */
    robbed: {
      friendly: 'Take the shiny thing and leave me alone! These are my ruins!',
      hostile: 'Grrr! Thief! Get out of my ruins!',
      neutral: 'Hm? Something went missing… No, nothing. Go away!',
    },
    hostile: 'Grrr! You tried to trick me once already! Away, or I bite!',
    greeting: script(
      'Stop! These are my ruins. My stones, my treasures!',
      'Nothing here. Nothing shiny. Not at all!',
    ),
  },
  chest: {
    opened: 'The old chest stands open. There is nothing more inside.',
    closed: 'A wooden chest bound with iron. Moss covers the hinges, but the lid looks intact.',
    open: 'Open the chest.',
    leave: 'Leave it.',
  },
  inn: {
    rested: 'Slept well? The bed is yours whenever you need it.',
    welcome:
      'Come in out of the wind! Well, up to the porch at least. I have just scrubbed the floors.',
    bed: `A warm bed is ${bedPrice}, if you need one. You look like you do.`,
    tooDear: `A warm bed is ${bedPrice}. Come back when you have them; the porch is free.`,
    take: `Take a bed for the night (${bedPrice}).`,
  },
  camp: {
    rested: 'The fire is warm and you are rested. If you fall, you will wake up here.',
    getUp: 'Get up.',
    tired: 'The campfire crackles. A rest here would heal you, and it costs nothing.',
    rest: 'Rest by the fire.',
    notNow: 'Not now.',
  },

  bridge: {
    done: {
      bring_timber:
        'Good, straight timber. My masons are hammering the frame together as we speak.',
      pay_masons: 'Every coin counted, and not one missing. The masons have already set out.',
      lift_stones:
        'The masons came back pale as flour. They say somebody lifted the fallen stones back onto the piers. By hand!',
    },
    welcomeAfter: 'Welcome to Birchford, traveller. You come on a day of wonders.',
    doneBySomebody: 'Somebody has been at work on the old bridge.',
    wasItYou: 'Was that you? Then let us finish it together.',
    itWasMe: 'It was me. Let us finish it.',
    offer: script(
      'Welcome to Birchford, traveller. We do not see many new faces these days.',
      'The old stone bridge beyond the ruins has fallen into the river, and nobody has crossed to Greyridge since.',
      `My masons could mend it with ${BRIDGE_TIMBER} bundles of timber. The carter lost some on the way here. Or bring ${bridgeCoins}, and they buy their own.`,
      'Or lift the fallen stones yourself. My grandmother always said it could be done.',
    ),
    accept: 'I will help you mend the bridge.',
    active: `The masons are waiting. ${BRIDGE_TIMBER} bundles of timber, ${bridgeCoins}, or a very strong back: any of them will do.`,
    activeNoStones: `So the stones would not move for you? No shame in that. ${BRIDGE_TIMBER} bundles of timber or ${bridgeCoins} will do as well.`,
    whereTimber:
      'Look for the timber along the paths: on the road from the camp, by the old ruins, and near the bridge.',
    giveTimber: `Here are ${BRIDGE_TIMBER} bundles of timber.`,
    giveCoins: `Here are ${bridgeCoins} for the masons.`,
    backSoon: 'I will be back.',
    ready: 'The masons have all they need.',
    sayTheWord: 'Say the word, traveller, and the way to Greyridge is open again.',
    open: 'Open the bridge.',
    completed: script(
      'The bridge stands! I walked over it this morning, there and back. Twice.',
      'My grandmother crossed it to be married. She would have liked you, traveller.',
    ),
    /** At the bridge itself. */
    waitsForElder:
      'The masons have everything they need. They are only waiting for a word from the village elder in Birchford.',
    stonesSank:
      'You gave these stones all your strength, and they sank even deeper into the mud. It will take timber, or masons, to mend the bridge.',
    broken: script(
      'The middle of the old bridge lies in the river. There is no way across.',
      'Some of the fallen stones are within reach of the bank. They look very heavy.',
    ),
    lift: 'Lift the stones back into place.',
  },

  crabs: {
    done: {
      lure_crabs:
        'I saw it from here! They trotted after that bait like two puppies, straight into the deep.',
      fight_crabs: 'I heard the clatter all the way out here. Those two will not steal bait again.',
    },
    bridgeNews:
      'They mended the bridge, I hear. All that hammering upstream. The fish heard it too.',
    goneAlready: 'Shh. Listen. No snapping! The crabs at my crates are gone.',
    doneBySomebody: 'Somebody has chased them off.',
    wasItYou: 'That was you? Then I owe you something.',
    itWasMe: 'It was me.',
    offer: script(
      'Shh. You will scare the fish. If there are any left to scare.',
      'It is the crabs. Two big ones, over at my crates on the shore. They eat my bait, and without bait there is no fish.',
      'A quick hand could lead them back into the lake with a bit of that bait. Or you give them a good whack.',
    ),
    accept: 'I will get rid of the crabs.',
    active:
      'They are still there. I can hear them chewing. Take some bait from the crates, or take a weapon.',
    activeNoBait:
      'So they liked your fingers better than the bait? It will have to be the whack, then.',
    where: 'My crates are on the shore, just right of the pier.',
    onIt: 'I am on it.',
    ready: 'The crabs are gone!',
    turnIn: 'Your bait is safe now.',
    completed: 'Shh. Three bites since this morning. Three! I had forgotten what it feels like.',
    /** At the crates. */
    leave:
      'You toss the bait further and further out. The crabs scuttle after it, into the lake and out of sight.',
    wipeHands: 'Wipe your hands.',
    plunder:
      'Two crabs, each as big as a shield, are plundering the crates of bait. They have not noticed you.',
    wary: 'The crabs click their claws at you. They will not fall for the bait any more.',
    lure: 'Lure them into the lake with some bait.',
    attack: 'Attack the crabs.',
  },

  healer: {
    /** The innkeeper. */
    bridgeNews: 'Did you hear? The bridge stands again! The masons drank half my cellar on it.',
    freeAlready: 'You have seen Mira, our healer? In Gloomfen? And she is well? Say that again!',
    itWasMe: 'Mira is free. She is on her way.',
    offer:
      'Mira, our healer, went to pick herbs in Gloomfen, and she is not back yet. She has never been gone this long.',
    accept: 'I will look for Mira.',
    active:
      'Any sign of Mira? The best herbs grow on a small island in the south of Gloomfen. She always goes there.',
    ready: 'You are covered in mud up to your ears. Does that mean… did you find her?',
    turnIn: 'Mira is safe. She is on her way.',
    completed:
      'Mira is back, and the whole house smells of herbs. I will never complain about it again.',
    /** On the island. */
    freed: {
      sneak_past:
        'You slip between the caps without a sound. Mira hands you a smoking bundle of herbs over the trunk. One breath of it, and the mushrooms shuffle off into the pool.',
      heave_trunk:
        'You heave the crown out of the mud and let it fall. The whole island jumps. The mushrooms, who listen with their feet, dive into the pool in terror.',
      fight_mushrooms: 'Nothing stands on the way to the island any more.',
    },
    wayIsClear: 'The way to Mira is clear.',
    thanks: script(
      'Ha! Did you see them run? Thank you, stranger! I am Mira.',
      'Go ahead and tell the innkeeper. I will pack my herbs and follow you.',
    ),
    mushrooms:
      'Two poisonous mushrooms sway on the only way to the island. Somebody waves from behind a fallen tree.',
    careful: 'Careful! I have herbs they cannot stand the smoke of. Get past them to me, quietly!',
    watched: 'They are watching you now! You will not get past them unseen again.',
    shakeThem:
      'Or shake them off! They feel every step. The top of this tree lies on the bank behind the pool.',
    sneak: 'Sneak past the mushrooms.',
    attack: 'Attack the mushrooms.',
    treeStuck: 'The tree has settled deeper into the mud. You will not move it again.',
    tree: script(
      'The crown of a dead tree sticks out of the mud. Its trunk lies across a small island.',
      'Two mushrooms stand over there, and somebody behind the trunk. If the tree came down hard, the ground would shake.',
    ),
    heave: 'Heave the tree up and let it crash down.',
    trapped: 'Watch out for the mushrooms! I cannot get past them.',
    holdOn: 'Hold on.',
    free: script(
      'Thank you, stranger! I am Mira. Two days with those mushrooms, and not one word out of them.',
      'Go ahead and tell the innkeeper I am well. I will pack my herbs and follow you.',
    ),
  },

  lights: {
    done: {
      comfort_ghost: 'You talked to it? All these years, and nobody had ever just listened.',
      bury_medallion:
        'So that was all it wanted: its medallion, and its name. You have a good heart.',
      fight_ghost:
        'You fought it? Well. It is quiet there now. I will plant something on the grave.',
    },
    /** While she is with the hero: she may have been there, or have joined only afterwards. */
    doneBeside: {
      comfort_ghost: 'Somebody had to listen to it. All these years, and nobody ever did.',
      bury_medallion:
        'So that was all it wanted: its medallion, and its name. You have a good heart.',
      fight_ghost: 'I wish there had been another way. I will plant something on the grave.',
    },
    greeting: 'There you are! I have had three bowls of soup and slept in a dry bed.',
    greetingBeside:
      'You know, walking with you beats sitting on that island. There is something I wanted to ask you.',
    goneAlready: 'It was about the lights over the old graveyard. But they are gone!',
    itWasMe: 'There was a ghost. It is at rest now.',
    offer:
      'One thing will not let me go. Every night on that island I saw a light wander over the old graveyard.',
    ask: 'And I heard somebody weep. Whoever it is, they need help. Would you go and look?',
    askBeside: 'And I heard somebody weep. Whoever it is, they need help. Shall we go and look?',
    accept: 'I will look into the lights.',
    where: 'The graveyard lies in the west of Gloomfen. Follow the path, and then the light.',
    aboutMedallion:
      'A medallion? Those were buried with their owners. Somebody must be missing it.',
    advice: 'The dead who find no rest have mostly lost something. Ask before you draw your sword.',
    ready: 'No light last night! I sat at the window until morning. Was that you?',
    readyBeside: 'Do you feel it? The fen is quiet. No light, and nobody weeping.',
    itWorked: 'Whatever you did, it worked.',
    turnIn: 'The ghost is at rest.',
    completed: 'The nights are dark again, as nights should be. I have never slept better.',
    ifHurt: 'If you get hurt out there, you know where to find me.',
    ifHurtBeside: 'If you get hurt, tell me. I am right behind you.',
    letUsGoOn: 'Let us go on.',
    /** At the graveyard. */
    comforted: {
      ghost: 'You… you stayed. You listened. I had forgotten how that feels.',
      narrator:
        'The light grows warm. The ghost drifts to its grave, slowly, like somebody going home.',
    },
    buried: {
      narrator:
        'You press the medallion into the soft earth. For a moment you can read the name on the cross.',
      ghost: 'Mine. My name… Elmoren. I remember. Thank you, stranger. I can sleep now.',
    },
    quiet: 'The graveyard is quiet.',
    restWell: 'Rest well.',
    ghostTooEarly: script(
      'A pale shape drifts over the graves and weeps. It looks right through you.',
      'Whatever it is waiting for, you cannot help it yet.',
    ),
    leaveIt: 'Leave it alone.',
    youCarryIt:
      'You carry it! My medallion! Lay it into my grave, by the cross at the broken wall…',
    myMedallion:
      'My medallion… I lost it south of here, where the long pool ends. Without it I cannot find my name.',
    onlyWords: 'Words… only words. They blow through me like the wind.',
    ghostTurns: 'A pale shape drifts over the graves and weeps. Slowly it turns to you.',
    ghostSpeaks: 'Cold… so cold. Is somebody there? Nobody ever answers me.',
    comfort: 'Stay with the ghost and comfort it.',
    miraAdvice: 'It is only lonely. Talk to it. I will hold the lantern, and your hand if need be.',
    attack: 'Attack the ghost.',
    bury: 'Bury the medallion.',
    cross: 'A stone cross by the broken wall. The name on it has worn away.',
    hollow: 'A round hollow is cut into the stone, as if something belonged there.',
    hollowFits: 'A round hollow is cut into the stone. It is just the size of the medallion.',
  },

  mira: {
    askToJoin: 'Come with me, Mira.',
    askToWait: 'Wait for me at the inn.',
    leaves: script(
      'My feet could do with a rest, I admit. You will find me at the inn, by the soup.',
      'Come and get me when you need me. And do not get stabbed in the meantime!',
    ),
    seeYouThere: 'See you there.',
    joins: script(
      'With you? I have sat still long enough! Herbs, bandages, my good hat… done.',
      'Lead the way. I will be right behind you.',
    ),
  },

  mine: {
    done: {
      collapse_shaft: 'The whole ridge shook! My anvil jumped a foot. Was that you?',
      treat_wound:
        'It was hurt? All those weeks we were afraid of a giant with a sore leg… and nobody thought to ask.',
      fight_cyclops:
        'Look at those dents in your armour. Whatever was up there hit hard. But you hit harder!',
    },
    locked: script(
      'Mind the sparks. And the anvil. Mostly the anvil.',
      'All my iron came from the mine in Greyridge. Then, one night, the hammers up there went silent.',
    ),
    noCart:
      'Now the bridge is mended, and still no cart comes down from the ridge. I do not like it.',
    horseshoes: 'I am down to old horseshoes now. Good thing nobody here is in a hurry.',
    freeAlready: script(
      'The bridge is mended, and last night I heard a hammer up on the ridge!',
      'Somebody must have cleared the mine. Do you know anything about that?',
    ),
    itWasMe: 'It was me. The mine is free.',
    offer: script(
      'The bridge is mended, and still no cart comes down from Greyridge.',
      'The miners who came back speak of a giant with one eye, down at the end of the mine. Not one of them will go near it.',
      'No mine, no iron. Would you go? But rest first, and come back in one piece. This is no work for a beginner.',
    ),
    accept: 'I will see what is in the mine.',
    active:
      'Over the bridge, up the canyon, and along the rails to the very end. That is where they saw the giant.',
    aboutShaft:
      'There is an old shaft back there, with props as rotten as my first cart. One good kick would bring it down.',
    shaftFailed: 'So the old shaft would not come down for you? Then it will have to be the sword.',
    ready: 'You are back! And in one piece!',
    tellMe: 'Tell me it is over. Tell me I can light the big forge again.',
    turnIn: 'It is over. The mine is free.',
    giveMeAMoment: 'Give me a moment.',
    completed: script(
      'Do you hear that? Hammers! Up on the ridge, all day long. The finest music there is.',
      'The first cart of iron came over your bridge this morning. Birchford owes you, my friend.',
    ),
    /** At the end of the mine. */
    collapsed:
      'The prop gives way, and the mountain groans. The cyclops howls, grabs its skulls and flees down the shaft, before the roof comes down behind it.',
    treated: script(
      'Mira walks up to the giant, very slowly, talking all the while. With one jerk she pulls the pick out of its leg.',
      'The cyclops roars. Then it looks at the clean bandage, and at her. It whistles for its skulls and climbs down the shaft, back to where it came from.',
    ),
    treatedMira: 'There. Keep it dry for a week! …Do you think it heard me?',
    nothingMoves: 'Nothing moves at the end of the mine any more.',
    dustSettles: 'The dust settles. For the first time in weeks, the mine is only a mine.',
    catchBreath: 'Catch your breath.',
    cyclops:
      'A cyclops, as tall as the props of the mine. It drags one leg, and a broken pick sticks out of it.',
    shaftGuarded:
      'It has pushed its back against the wall. You will not get past it to the shaft again.',
    shaftBehind:
      'Two skulls circle around it. Behind them an old shaft yawns, held up by rotten props.',
    miraWait: 'Wait! It is not angry, it is in pain. Look at that leg. Let me go to it.',
    treat: 'Let Mira treat its wound.',
    attack: 'Attack the cyclops.',
    propWedged: 'The prop you cracked has wedged itself tight. The shaft will not come down.',
    shaft: script(
      'The monsters came up this shaft. Its props are rotten, and one of them is cracked right through.',
      'One kick in the right place, and all of it comes down. But the cyclops is only a few steps away.',
    ),
    kick: 'Kick out the cracked prop, quick and quiet.',
  },
};
