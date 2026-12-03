(function() {
  var game;
  var ui;

  var DateOptions = {hour: 'numeric',
                 minute: 'numeric',
                 second: 'numeric',
                 year: 'numeric',
                 month: 'short',
                 day: 'numeric' };

var main = function(dendryUI) {
    ui = dendryUI;
    game = ui.game;

    var originalDisplayContent = ui.displayContent;
    ui.displayContent = function(paragraphs, faceImage) {
      var before = this.$content.children().length;
      var result = originalDisplayContent.call(this, paragraphs, faceImage);
      var sceneId = this.dendryEngine.state.sceneId;
      this.$content.children().slice(before)
        .addClass('live-content')
        .attr('data-live-scene', sceneId);
      return result;
    };


    // Flatten [+ Q.x +] content (arrays) into plain text for cards.
    function flat(x) {
      if (x === undefined || x === null) { return x; }
      if (typeof x === 'string') { return x; }
      var html = ui.contentToHTML.convertLine(x);
      return $('<span>').html(html).text();
    }

    function fixCards(cards) {
      if (!Array.isArray(cards)) { return cards; }
      return cards.map(function(c) {
        if (!c) { return c; }
        var copy = Object.assign({}, c);
        copy.title = flat(c.title);
        copy.subtitle = flat(c.subtitle);
        if (copy.unavailableSubtitle !== undefined) {
          copy.unavailableSubtitle = flat(c.unavailableSubtitle);
        }
        return copy;
      });
    }

    ['displayHand', 'displayDecks', 'displayPinnedCards', 'displayMyNewRow']
      .forEach(function(name) {
        var original = ui[name];
        ui[name] = function(cards, extra) {
          var r = original.call(ui, fixCards(cards), extra);
          $('#content > hr').not('#read-marker, .live-content').addClass('ui-divider');
          window.tagCards();
          if (name === 'displayPinnedCards') { window.buildLeadershipBoard(); }
          return r;
        };
      });


    // =====================================================================
    // SECONDARY HAND
    // =====================================================================

    // Decks that feed the secondary hand instead of the main hand.
    var SECONDARY_DECKS = ['regt'];

    function secKey(sceneId) { return sceneId + '::secondary'; }

    // Secondary hand lives in engine state (saved/loaded with the game).
    function secHand() {
      var e = ui.dendryEngine;
      var hands = e.state.currentHands;
      var key = secKey(e.state.sceneId);
      if (!hands[key]) { hands[key] = []; }
      var map = {};
      hands[key].forEach(function(c) { map[c.id] = c; });
      var ok = e.__filterViewable(map);
      hands[key] = hands[key].filter(function(c) { return ok[c.id]; });
      return hands[key];
    }

    function secMax() {
      var e = ui.dendryEngine;
      var n = Number(e.state.qualities.secondary_max_cards);
      if (isNaN(n) || n < 0) {
        var scene = game.scenes[e.state.sceneId];
        n = (scene && scene.maxCards) || 0;
      }
      return n;
    }

    // Build (or rebuild) the secondary section directly under the main hand.
    function buildSecondary() {
      $('#content .secondary-section').remove();
      var e = ui.dendryEngine;
      var scene = game.scenes[e.state.sceneId];
      if (!scene || !scene.isHand || !(scene.maxCards > 0)) { return; }

      var $anchor = $('#content ul.hand').not('.secondary-hand').first();   // main hand
      if (!$anchor.length) { return; }

      var hand = secHand();
      var max = secMax();
      var full = hand.length >= max;

      // Find the stock-rendered secondary deck(s); keep them hidden in place
      // and use clones, so we can always rebuild from them.
      var $sources = [];
      SECONDARY_DECKS.forEach(function(id) {
        var $li = $('#content ul.decks').not('.secondary-decks')
                    .find('li.deck').has('a.card[card-id="' + id + '"]').first();
        if ($li.length) { $sources.push({id: id, $li: $li}); }
      });
      if (!$sources.length && !hand.length) { return; }

      var $sec = $('<div>').addClass('secondary-section');
      $sec.append($('<hr>').addClass('ui-divider'));

      if ($sources.length) {
        $sec.append($('<p>').addClass('deck-description')
          .text('Regional Affairs - click the deck to draw a card into the regional hand.'));
        var $decks = $('<ul>').addClass('decks secondary-decks');
        $sources.forEach(function(s) {
          s.$li.hide().addClass('secondary-source');
          var $copy = s.$li.clone().show().removeClass('secondary-source unavailable-card');
          $copy.find('.card-tooltip').remove();
          var canDraw = !full && !!e._drawFromDeck(s.id);
          var tip = full ? 'Regional hand is full.' : (canDraw ? '' : 'No cards available from deck.');
          if (tip) { $copy.find('a.card').append($('<span>').addClass('card-tooltip').text(tip)); }
          if (!canDraw) { $copy.addClass('unavailable-card'); }
          $decks.append($copy);
        });
        $sec.append($decks);

        // if the stock deck row has nothing visible left, hide it and its caption
        var $stock = $('#content ul.decks').not('.secondary-decks');
        if (!$stock.find('li.deck:visible').length) {
          $stock.hide().prev('p.deck-description').hide();
        }
      }

      if (max > 0) {
        $sec.append($('<p>').addClass('hand-description secondary-hand-description')
          .text('Regional hand - click a card to play.'));
        var $hand = $('<ul>').addClass('hand secondary-hand');
        for (var i = 0; i < max; i++) {
          var $li = $('<li>').addClass('card-in-hand');
          var card = hand[i];
          if (card) {
            var img = e._resolveImage(game.scenes[card.id] && game.scenes[card.id].cardImage);
            var $a = $('<a>').addClass('card').attr({href: '#', 'card-id': card.id, title: flat(card.title)});
            if (img) { $a.append($('<img>').addClass('card-img').attr({src: img})); }
            $li.append($a).append($('<span>').addClass('card-caption').text(flat(card.title)));
          } else {
            $li.append($('<div>').addClass('blank-card'));
          }
          $hand.append($li);
        }
        $sec.append($hand);
      }

      $anchor.after($sec);
      window.tagCards();
    }

    function drawSecondary(deckId) {
      var e = ui.dendryEngine;
      var hand = secHand();
      if (hand.length >= secMax()) { return; }
      var card = e._drawFromDeck(deckId);
      if (!card) { return; }
      e.state.lastDrawnCard = card;
      card.image = game.scenes[card.id].cardImage;
      hand.push(card);
      buildSecondary();
    }

    function playSecondary(cardId) {
      var e = ui.dendryEngine;
      var hand = secHand();
      for (var i = 0; i < hand.length; i++) {
        if (hand[i].id == cardId) { hand.splice(i, 1); break; }
      }
      e.state.lastPlayedCard = game.scenes[cardId];
      delete e.choiceCache;
      e.goToScene(cardId);
    }

    // The one public entry point. Called from on-display in the @main scenes.
    // on-display runs BEFORE the engine draws decks/hand, so wait one tick.
    window.renderSecondaryHand = function() {
      setTimeout(buildSecondary, 0);
    };

    // One-time click wiring (idempotent).
    if (!window.__secClicksInstalled) {
      window.__secClicksInstalled = true;
      var content = ui.$content[0];

      // Clicks inside the secondary section: handle them ourselves.
      content.addEventListener('click', function(ev) {
        var a = ev.target.closest && ev.target.closest('.secondary-section a.card');
        if (!a) { return; }
        ev.preventDefault();
        ev.stopPropagation();
        var $li = $(a).closest('li');
        if ($li.hasClass('unavailable-card')) { return; }
        var id = $(a).attr('card-id');
        if ($li.closest('ul').hasClass('secondary-decks')) { drawSecondary(id); }
        else { playSecondary(id); }
      }, true);

      // Clicks on the stock main decks/hand: the stock code redraws '.hand'
      // (it would also hit our secondary list), so un-class ours first and
      // rebuild once the stock handler has finished.
      content.addEventListener('click', function(ev) {
        var a = ev.target.closest && ev.target.closest('a.card');
        if (!a || a.closest('.secondary-section')) { return; }
        if (!a.closest('ul.decks, ul.hand')) { return; }
        $('#content ul.secondary-hand').removeClass('hand');
        setTimeout(buildSecondary, 0);
      }, true);
    }



    var originalDisplayChoices = ui.displayChoices;
    ui.displayChoices = function(choices) {
      var clean = choices.map(function(c) {
        var copy = Object.assign({}, c);
        delete copy.image;
        return copy;
      });
      return originalDisplayChoices.call(this, clean);
    };



// Frequency-based card draws.
    var DRAW_MODE = 'seeded';    // 'weighted' = random, weighted by frequency
                                 // 'highest'  = highest frequency always first
                                 // 'lowest'   = lowest frequency always first
                                 // 'seeded'   = weighted by frequency, but the dice
                                 //              come from Q.seed (repeatable)
    var SHARPEN = 1;             // weighted/seeded: 2-4 favours high frequency more

    // Small seeded PRNG (mulberry32): same input -> same number in [0,1)
    function seededRandom(seed) {
      var t = (seed >>> 0) + 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function hashString(s) {
      var h = 2166136261;
      for (var i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    }

    var engineProto = Object.getPrototypeOf(ui.dendryEngine);
    engineProto._drawFromDeck = function(deckId) {
      var deck = this.game.scenes[deckId];
      var viewable = this._compileChoices(deck);
      if (!viewable) { return null; }

      // Cards in EITHER hand are excluded from the pool; the seeded roll
      // uses the length of the hand this deck feeds.
      var hands = this.state.currentHands;
      var sid = this.state.sceneId;
      var primaryCards = hands[sid] || [];
      var secondaryCards = hands[sid + '::secondary'] || [];
      var handCards = (SECONDARY_DECKS.indexOf(deckId) >= 0) ? secondaryCards : primaryCards;
      var hand = primaryCards.concat(secondaryCards).map(function(c) { return c.id; });
      var game = this.game;
      var self = this;

      var pool = viewable.filter(function(c) {
        var s = game.scenes[c.id];
        return c.canChoose && s && s.isCard && hand.indexOf(c.id) < 0;
      });
      if (pool.length === 0) { return null; }

      function freq(c) {
        var s = game.scenes[c.id];
        var f = s.frequency;
        if (s.frequencyVar) { f = self._runExpression(s.frequencyVar); }
        if (f === null) { return Infinity; }
        if (f === undefined || isNaN(f)) { return 100; }
        return Math.max(0, f);
      }

      if (DRAW_MODE === 'highest' || DRAW_MODE === 'lowest') {
        var pick = pool[0], pickF = freq(pool[0]);
        for (var i = 1; i < pool.length; i++) {
          var f = freq(pool[i]);
          if ((DRAW_MODE === 'highest' && f > pickF) ||
              (DRAW_MODE === 'lowest' && f < pickF)) {
            pick = pool[i]; pickF = f;
          }
        }
        return pick;
      }

      var inf = pool.filter(function(c) { return freq(c) === Infinity; });
      if (inf.length) { return inf[0]; }

      var weights = pool.map(function(c) { return Math.pow(freq(c), SHARPEN); });
      var total = weights.reduce(function(a, b) { return a + b; }, 0);

      // the dice roll: from Q.seed (seeded) or the engine RNG (weighted)
      var roll;
      if (DRAW_MODE === 'seeded') {
        var seed = Number(this.state.qualities.seed) || 0;
        roll = seededRandom(seed + hashString(deckId) + handCards.length * 7919);
      } else {
        roll = this.random.random();
      }

      if (total <= 0) { return pool[Math.floor(roll * pool.length)]; }
      var r = roll * total;
      for (var j = 0; j < pool.length; j++) {
        r -= weights[j];
        if (r < 0) { return pool[j]; }
      }
      return pool[pool.length - 1];
    };



  
  };

  var TITLE = "Weimar History: An Alternate Perspective" + '_' + "GaufenSpelt";


  window.showStats = function() {
    if (window.dendryUI.dendryEngine.state.sceneId.startsWith('library')) {
        window.dendryUI.dendryEngine.goToScene('backSpecialScene');
    } else {
        window.dendryUI.dendryEngine.goToScene('library');
    }
  };

  window.showCredits = function() {
    if (window.dendryUI.dendryEngine.state.sceneId.startsWith('credits')) {
        window.dendryUI.dendryEngine.goToScene('backSpecialScene');
    } else {
        window.dendryUI.dendryEngine.goToScene('credits');
    }
  };
  
    window.updateSandboxLink = function() {
    var sandboxLink = document.getElementById('sandbox-link');
    if (!sandboxLink) return;
    var sandbox = window.dendryUI.dendryEngine.state.qualities.sandbox;
    sandboxLink.style.display = (sandbox === 1) ? 'inline' : 'none';
  };

  window.showSandbox = function() {
      if (window.dendryUI.dendryEngine.state.sceneId.startsWith('sandbox')) {
          window.dendryUI.dendryEngine.goToScene('backSpecialScene');
      } else {
          window.dendryUI.dendryEngine.goToScene('sandbox');
      }
  };

  // TODO: update audio displays
  window.updateAudio = function(song) {
      var now_playing = document.getElementById('currently_playing');
      if (song) {
          var a = song.split('/');
          now_playing.textContent = a[a.length-1];
      } else {
          var s = window.dendryUI.currentAudioURL;
          var a = s.split('/');
          now_playing.textContent = a[a.length-1];
      }
  };

  // sets the volume
  window.setVolume = function(volume) {
      if (window.dendryUI.currentAudio) {
          window.dendryUI.volume = volume/100;
          window.dendryUI.currentAudio.volume = volume/100;
      }
  };

  // go to the next song - this just sets the time to 9999 lol.
  window.shuffle = function() {
      if (window.dendryUI.currentAudio) {
          window.dendryUI.currentAudio.currentTime = 9999;
      }
  };

  // toggles pause or play of music
  window.togglePausePlay = function() {
      if (window.dendryUI.currentAudio) {
          if (window.dendryUI.currentAudio.paused) {
            window.dendryUI.currentAudio.play();
            document.getElementById('pause-button-image').style.display = "inline";
            document.getElementById('play-button-image').style.display = "none";
            document.getElementById('pause-button');
            document.getElementById('pause-button-text').textContent = "Pause";
          } else {
            window.dendryUI.currentAudio.pause();
            document.getElementById('play-button-image').style.display = "inline";
            document.getElementById('pause-button-image').style.display = "none";
            document.getElementById('pause-button-text').textContent = "Play";
          }
      }
  };
  
  window.showOptions = function() {
      var save_element = document.getElementById('options');
      window.populateOptions();
      save_element.style.display = "block";
      if (!save_element.onclick) {
          save_element.onclick = function(evt) {
              var target = evt.target;
              var save_element = document.getElementById('options');
              if (target == save_element) {
                  window.hideOptions();
              }
          };
      }
  };

  window.hideOptions = function() {
      var save_element = document.getElementById('options');
      save_element.style.display = "none";
  };

  window.disableBg = function() {
      window.dendryUI.disable_bg = true;
      document.body.style.backgroundImage = 'none';
      window.dendryUI.saveSettings();
  };

  window.enableBg = function() {
      window.dendryUI.disable_bg = false;
      window.dendryUI.setBg(window.dendryUI.dendryEngine.state.bg);
      window.dendryUI.saveSettings();
  };

  window.disableAnimate = function() {
      window.dendryUI.animate = false;
      window.dendryUI.saveSettings();
  };

  window.enableAnimate = function() {
      window.dendryUI.animate = true;
      window.dendryUI.saveSettings();
  };

  window.disableAnimateBg = function() {
      window.dendryUI.animate_bg = false;
      window.dendryUI.saveSettings();
  };

  window.enableAnimateBg = function() {
      window.dendryUI.animate_bg = true;
      window.dendryUI.saveSettings();
  };

  window.disableAudio = function() {
      window.dendryUI.toggle_audio(false);
      window.dendryUI.saveSettings();
  };

  window.enableAudio = function() {
      window.dendryUI.toggle_audio(true);
      window.dendryUI.saveSettings();
  };

  window.enableImages = function() {
      window.dendryUI.show_portraits = true;
      window.dendryUI.saveSettings();
  };

  window.disableImages = function() {
      window.dendryUI.show_portraits = false;
      window.dendryUI.saveSettings();
  };

  window.enableLightMode = function() {
      window.dendryUI.dark_mode = false;
      document.body.classList.remove('dark-mode');
      window.dendryUI.saveSettings();
      window.applyOminousTheme();
  };
  window.enableDarkMode = function() {
      window.dendryUI.dark_mode = true;
      document.body.classList.add('dark-mode');
      window.dendryUI.saveSettings();
      window.applyOminousTheme();
  };

  // populates the checkboxes in the options view
  window.populateOptions = function() {
    var disable_bg = window.dendryUI.disable_bg;
    var animate = window.dendryUI.animate;
    var disable_audio = window.dendryUI.disable_audio;
    var show_portraits = window.dendryUI.show_portraits;
    if (disable_bg) {
        $('#backgrounds_no')[0].checked = true;
    } else {
        $('#backgrounds_yes')[0].checked = true;
    }
    if (animate) {
        $('#animate_yes')[0].checked = true;
    } else {
        $('#animate_no')[0].checked = true;
    }
    if (disable_audio) {
        $('#audio_no')[0].checked = true;
    } else {
        $('#audio_yes')[0].checked = true;
    }
    if (show_portraits) {
        $('#images_yes')[0].checked = true;
    } else {
        $('#images_no')[0].checked = true;
    }
    if (window.dendryUI.dark_mode) {
        $('#dark_mode')[0].checked = true;
    } else {
        $('#light_mode')[0].checked = true;
    }
  };


  window.change_var = function(variable, amount, min, max) {
    var q = dendryUI.dendryEngine.state.qualities;
    var newVal = (q[variable] || 0) + amount;
    if (min !== undefined) newVal = Math.max(min, newVal);
    if (max !== undefined) newVal = Math.min(max, newVal);
    q[variable] = newVal;
    window.updateSidebar();
};


  window.SidebarRemoval = function() {
  var page = document.getElementById('page');
  var wrapper = document.getElementById('tools_wrapper');
  var bottom = document.getElementById('bottom_panel');
  if (!page || !wrapper) return;
  wrapper.style.display = 'none';
  if (bottom) bottom.style.display = 'none';
  page.style.gridTemplateColumns = '1fr';
  page.style.gridTemplateAreas = '"main"';
};

window.SidebarAdd = function() {
  var page = document.getElementById('page');
  var wrapper = document.getElementById('tools_wrapper');
  var bottom = document.getElementById('bottom_panel');
  if (!page || !wrapper) return;
  wrapper.style.removeProperty('display');
  if (bottom) bottom.style.removeProperty('display');
  page.style.removeProperty('grid-template-columns');
  page.style.removeProperty('grid-template-areas');
};


  // This function allows you to modify the text before it's displayed.
  // E.g. wrapping chat-like messages in spans.
  window.displayText = function(text) {
    return window.colorizePartyNames(text);
  };

  // This function allows you to do something in response to signals.
  window.handleSignal = function(signal, event, scene_id) {
  if (signal === 'scene-arrival') window.updateBottomPanel();
};
  
  // This function runs on a new page. Right now, this auto-saves.
  window.onNewPage = function() {
    var scene = window.dendryUI.dendryEngine.state.sceneId;
    if (scene != 'root' && scene != "sandbox" && !window.justLoaded) {
        window.dendryUI.autosave();
    }
    if (window.justLoaded) {
        window.justLoaded = false;
    }
    window.updateBottomPanel();
  };

  window.refreshLiveContent = function() {
  var engine = dendryUI.dendryEngine;
  var sceneId = engine.state.sceneId;
  var scene = dendryUI.game.scenes[sceneId];
  if (!scene || scene.content === undefined) return;

  var $old = $('#content > .live-content[data-live-scene="' + sceneId + '"]')
               .not('.face-figure');
  if (!$old.length) return;

  var dc = engine._makeDisplayContent(scene.content, true);
  var $new = $(dendryUI.contentToHTML.convert(dc))
               .filter(function() { return this.nodeType === 1; });

  var oldText = $old.map(function() { return $(this).text(); }).get().join('|');
  var newText = $new.map(function() { return $(this).text(); }).get().join('|');
  if (oldText === newText) return;

  $new.addClass('live-content').attr('data-live-scene', sceneId);
  $old.first().before($new);
  $old.remove();
};


  window.scenesWithTag = function(tag) {
  return Object.keys((dendryUI.game.tagLookup || {})[tag] || {});
};

window.getTags = function(sceneId) {
  if (!window.__tagsByScene) {
    var lookup = dendryUI.game.tagLookup || {};
    var byScene = {};
    Object.keys(lookup).forEach(function(tag) {
      Object.keys(lookup[tag]).forEach(function(id) {
        (byScene[id] = byScene[id] || []).push(tag);
      });
    });
    window.__tagsByScene = byScene;
  }
  return window.__tagsByScene[sceneId] || [];
};

window.hasTag = function(id, tag) { return window.getTags(id).indexOf(tag) >= 0; };

window.tagCards = function() {
  $('#content a.card[card-id]').each(function() {
    var $li = $(this).closest('li');
    var tags = window.getTags($(this).attr('card-id'));
    tags.forEach(function(t) { $li.addClass('tag-' + t); });
    if (!tags.length) $li.addClass('tag-other');
  });
};


  window.updateLeaderImages = function() {
  var Q = dendryUI.dendryEngine.state.qualities;
  var name = Q.spd_party_leader;
  var img = name
    ? 'img/portraits/' + name.toString().toLowerCase().replace(/\s+/g, '_') + '.jpg'
    : null;
  var ids = Object.keys((dendryUI.game.tagLookup || {}).leader || {});
  ids.forEach(function(id) {
    var scene = dendryUI.game.scenes[id];
    if (scene) { scene.cardImage = img; scene.faceImage = img; }
  });
};




window.computePinnedDescription = function() {
  var Qs = dendryUI.dendryEngine.state.qualities;
  var a = Qs.advisor_action_timer, f = Qs.fundraiser_timer;
  var adv = a <= 0 ? 'Advisors - an action is available.'
    : 'Advisors - next action available in ' + a + (a == 1 ? ' turn.' : ' turns.');
  var fund = 'Next fundraiser in ' + f + (f == 1 ? ' turn.' : ' turns.');

  Qs.pinnedCardsDescription = fund;               // bottom row text
  $('.pinned-text-description').text(fund);
  $('.advisor-text-description').text(adv);       // advisor row heading
};

window.buildLeadershipBoard = function() {
  $('#content .leadership-board').remove();
  var $pinned = $('#content ul.pinned-cards');
  if (!$pinned.length) return;

  var $leader   = $pinned.find('li.tag-leader');
  var $advisors = $pinned.find('li.tag-advisor');
  if (!$leader.length && !$advisors.length) return;

  var lname = dendryUI.dendryEngine.state.qualities.spd_party_leader;
  if (lname && $leader.length) {
    $leader.find('img.card-img').attr('src',
      'img/portraits/' + lname.toString().toLowerCase().replace(/\s+/g, '_') + '.jpg');
  }

  var $desc = $('#content .pinned-text-description').first();
  var $board = $('<div>').addClass('leadership-board');
  $board.append('<hr>');

  if ($leader.length) {
    $board.append($('<ul>').addClass('pinned-cards leader-row').append($leader));
  }
  if ($advisors.length) {
    $board.append(
      $('<p>').attr('class', $desc.attr('class') || '')
        .removeClass('pinned-text-description')
        .addClass('advisor-text-description')
    );
    $board.append($('<ul>').addClass('pinned-cards advisor-row').append($advisors));
  }

  ($desc.length ? $desc : $pinned.first()).before($board);

  if (!$pinned.children().length) {
    $pinned.hide();
    $desc.hide();
  }

  window.computePinnedDescription();
};


  var BOTTOM_PANEL_SCENE = 'news';
window.newsTab = BOTTOM_PANEL_SCENE;

window.changeNewsTab = function(newTab, tabId) {
  document.querySelectorAll('#news_tab_container .tab_button').forEach(function(b) {
    b.className = b.className.replace(' active', '');
  });
  var btn = document.getElementById(tabId);
  if (btn) btn.className += ' active';
  window.newsTab = newTab;
  window.updateBottomPanel();
};

window.updateBottomPanel = function() {
  var panel = $('#bottom_panel_content');
  if (!panel.length) return;
  var scene = dendryUI.game.scenes[window.newsTab || BOTTOM_PANEL_SCENE];
  if (!scene) return;
  panel.empty();
  dendryUI.dendryEngine._runActions(scene.onArrival);
  var dc = dendryUI.dendryEngine._makeDisplayContent(scene.content, true);
  panel.append(dendryUI.contentToHTML.convert(dc));
  if (scene.onDisplay) dendryUI.dendryEngine._runActions(scene.onDisplay);
};

  // TODO: have some code for tabbed sidebar browsing.
window.updateSidebar = function() {
  $('#qualities').empty();
  var scene = dendryUI.game.scenes[window.statusTab];
  dendryUI.dendryEngine._runActions(scene.onArrival);
  var displayContent = dendryUI.dendryEngine._makeDisplayContent(scene.content, true);
  $('#qualities').append(dendryUI.contentToHTML.convert(displayContent));

  if (scene.onDisplay) {
      dendryUI.dendryEngine._runActions(scene.onDisplay);
  }

  if (window.statusTab === 'status' || window.statusTab === 'status.politics' || window.statusTab === 'status.paramilitaries') {
      var Q = dendryUI.dendryEngine.state.qualities;
      var qualitiesEl = document.getElementById('qualities');
      var paragraphs = qualitiesEl.querySelectorAll('p');

      function attachPortrait(name, textPrefix, rowClass, imgClass) {
          if (!name) return;
          var para = Array.prototype.find.call(paragraphs, function(p) {
              return p.textContent.trim().indexOf(textPrefix) === 0;
          });
          if (!para) return;

          para.classList.add(rowClass);
          var slug = name.toString().toLowerCase().replace(/\s+/g, '_');
          var portrait = document.createElement('img');
          portrait.className = imgClass;
          portrait.onerror = function() { portrait.src = 'img/portraits/default.jpg'; };
          portrait.src = 'img/portraits/' + slug + '.jpg';
          para.appendChild(portrait);
      }

      var _lastFlagSlug = null;

      function attachFlag(slug, textPrefix, rowClass, imgClass) {
          if (!slug) return;
          var para = Array.prototype.find.call(paragraphs, function(p) {
              return p.textContent.trim().indexOf(textPrefix) === 0;
          });
          if (!para) return;

          para.classList.add(rowClass);

          if (slug === _lastFlagSlug) {
              var existing = para.querySelector('.' + imgClass);
              if (existing) return;
          }
          _lastFlagSlug = slug;

          var existing = para.querySelector('.' + imgClass);
          if (existing) existing.remove();

          var flagImg = document.createElement('img');
          flagImg.className = imgClass;
          flagImg.onerror = function() { flagImg.src = 'img/flags/weimar.jpg'; };
          flagImg.src = 'img/flags/' + slug + '.png';
          para.appendChild(flagImg);
      }

      attachFlag(Q.flag_slug, 'Flag:', 'country-name-row', 'status-flag');
      attachPortrait(Q.president, 'President:', 'president-row', 'status-portrait');
      attachPortrait(Q.chancellor, 'Chancellor:', 'chancellor-row', 'chancellor-portrait');
      attachPortrait(Q.spd_party_leader, 'SPD Leadership:', 'spdleader-row', 'spdleader-portrait');
      attachPortrait(Q.rb_leader, 'Reichsbanner Leadership:', 'spdleader-row', 'spdleader-portrait');
      attachPortrait(Q.rfb_leader, 'RFB Leadership:', 'spdleader-row', 'spdleader-portrait');
      attachPortrait(Q.sh_leader, 'Stahlhelm Leadership:', 'spdleader-row', 'spdleader-portrait');
      attachPortrait(Q.sa_leader, 'SA Leadership:', 'spdleader-row', 'spdleader-portrait');
      Array.prototype.forEach.call(qualitiesEl.querySelectorAll('.partyleader-row'), function(row) {
    if (row.querySelector('img.spdleader-portrait')) { return; }
    var parts = row.textContent.split('Leadership:');
    var name = parts[1] && parts[1].trim();
    if (!name) { return; }

    var slug = name.toLowerCase().replace(/\s+/g, '_');
    var portrait = document.createElement('img');
    portrait.className = 'spdleader-portrait';
    portrait.onerror = function() { portrait.src = 'img/portraits/default.jpg'; };
    portrait.src = 'img/portraits/' + slug + '.jpg';
    row.appendChild(portrait);
    });
  }
};

  window.changeTab = function(newTab, tabId) {
      if (tabId == 'poll_tab' && dendryUI.dendryEngine.state.qualities.historical_mode) {
          window.alert('Polls are not available in historical mode.');
          return;
      }
      var tabButton = document.getElementById(tabId);
      var tabButtons = tabButton.closest('.tab_container').getElementsByClassName('tab_button');
      for (i = 0; i < tabButtons.length; i++) {
        tabButtons[i].className = tabButtons[i].className.replace(' active', '');
      }
      tabButton.className += ' active';
      window.statusTab = newTab;
      window.updateSidebar();
  };

  window.onDisplayContent = function() {
    window.updateSidebar();
    window.updateSandboxLink();
    window.updateBottomPanel();
    window.applyOminousTheme();
};

  /*
   * This function copied from the code for Infinite Space Battle Simulator
   *
   * quality - a number between max and min
   * qualityName - the name of the quality
   * max and min - numbers
   * colors - if true/1, will use some color scheme - green to yellow to red for high to low
   * */
  window.generateBar = function(quality, qualityName, max, min, colors) {
      var bar = document.createElement('div');
      bar.className = 'bar';
      var value = document.createElement('div');
      value.className = 'barValue';
      var width = (quality - min)/(max - min);
      if (width > 1) {
          width = 1;
      } else if (width < 0) {
          width = 0;
      }
      value.style.width = Math.round(width*100) + '%';
      if (colors) {
          value.style.backgroundColor = window.probToColor(width*100);
      }
      bar.textContent = qualityName + ': ' + quality;
      if (colors) {
          bar.textContent += '/' + max;
      }
      bar.appendChild(value);
      return bar;
  };

  


  window.justLoaded = true;
  window.statusTab = "status";
  window.dendryModifyUI = main;
  console.log("Modifying stats: see dendryUI.dendryEngine.state.qualities");

  window.increaseFontSize = function() {
        window.dendryUI.font_size += 0.1;
        var fs = window.dendryUI.font_size;
        var sidebar_fs = fs - 0.1;
        document.getElementById("content").setAttribute("style", "font-size: " + fs + "em;");
        document.getElementById("stats_sidebar").setAttribute("style", "font-size: " + sidebar_fs + "em;");
        document.getElementById('font_size_value').textContent = window.dendryUI.font_size.toFixed(1) + "em";
        window.dendryUI.saveSettings();
  }

  window.decreaseFontSize = function() {
        window.dendryUI.font_size -= 0.1;
        var fs = window.dendryUI.font_size;
        var sidebar_fs = fs - 0.1;
        document.getElementById("content").setAttribute("style", "font-size: " + fs + "em;");
        document.getElementById("stats_sidebar").setAttribute("style", "font-size: " + sidebar_fs + "em;");
        document.getElementById('font_size_value').textContent = window.dendryUI.font_size.toFixed(1) + "em";
        window.dendryUI.saveSettings();
  }

  window.onload = function() {
    window.dendryUI.loadSettings({show_portraits: true});
    window.updateSandboxLink();
    if (window.dendryUI.dark_mode) {
        document.body.classList.add('dark-mode');
    }
    if (window.dendryUI.font_size != 1.1) {
        var fs = window.dendryUI.font_size;
        var sidebar_fs = fs - 0.1;
        document.getElementById("content").setAttribute("style", "font-size: " + fs + "em;");
        document.getElementById("stats_sidebar").setAttribute("style", "font-size: " + sidebar_fs + "em;");
    }
    document.getElementById('font_size_value').textContent = window.dendryUI.font_size.toFixed(1) + "em";
    window.pinnedCardsDescription = "Advisor cards - actions are only usable once per 6 months.";
    window.applyOminousTheme();
  };

}());





























window.showFocuses = function () {
    var bar = document.getElementById('focus-bar');
    if (!bar) return false;

    var Q = dendryUI.dendryEngine.state.qualities;

    var focuses = [
        {
            img: 'img/logo/focus/middle.jpg', name: 'Mittelstand Crisis',
            when: function () { return Q.middle_crisis; },
            desc: 'Driven by despair and absence of adequate representation by parties of both left and right, the middle class is effectively abandoned, especially with foreign competition and much more efficient competition at home. The old middle is forced to borrow at a high rate and sell at a relatively low rate to feed themselves, while the new middle is facing a crisis of identity and division, despite their more organized and vocal nature.'
        },
        {
            img: 'img/logo/focus/yogo.jpg', name: 'Youth Crisis',
            when: function () { return Q.youth_crisis; },
            desc: 'With youth being the most neglected by a wide range of parties, young and first-time voters are defecting to special-interest populists or otherwise radical parties, who present no viable option for them beyond protesting against the nature of the Reichstag and republic in general.'
        },
        {
            img: 'img/logo/focus/landvolkbewegung.jpg', name: 'Rural protests',
            when: function () { return Q.landvolkbewegung; },
            desc: 'Intensified by the global collapse of prices for grain and insufficient levels of tariffs placed onto imported production, farmers have rallied against their authorities, banks, landowners and are even enacting bombings and boycotts against urbanity. Main driving force behind their radical and uncompromissive behavior is Landvolkbewegung, radical nationalist, anti-republican movement (with grassroots tied to RLB and NSDAP) led by Claus Heim and Wilhelm Hamkens, is especially prominent in Schleswig-Holstein, Pomerania and has caused shockwave beyond East Elbian areas, creating momentum for agrarian forces.'
        }
    ];

    var visible = focuses.filter(function (f) { return f.when(); });

    // Nothing changed since the last build: leave the DOM alone (no flicker)
    var key = visible.map(function (f) { return f.name; }).join('|');
    if (bar.dataset.key === key) return true;
    bar.dataset.key = key;

    bar.innerHTML = '';
    bar.style.display = visible.length ? '' : 'none';   // collapse the reserved space when empty

    visible.forEach(function (f) {
        var item = document.createElement('div');
        item.className = 'focus-item';
        item.tabIndex = 0;

        var img = document.createElement('img');
        img.className = 'focus-icon';
        img.src = f.img;
        img.alt = f.name;

        var tip = document.createElement('div');
        tip.className = 'focus-tooltip';

        var title = document.createElement('div');
        title.className = 'focus-tooltip-title';
        title.textContent = f.name;

        var desc = document.createElement('div');
        desc.textContent = f.desc;

        tip.appendChild(title);
        tip.appendChild(desc);
        item.appendChild(img);
        item.appendChild(tip);
        bar.appendChild(item);
    });
    return true;
};

