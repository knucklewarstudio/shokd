const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import '@/game/engineBrowser';

import {
  SIZE,
  key,
  createGame,
  gameReducer,
  applyAction,
  canDeploy,
  canMoveTo,
  canLightspeedTo,
  canDismountTo,
  attackTargets,
  commandTargetOk,
  unitAt,
  generatorAt,
  who,
  sidesOf,
  DIFFICULTY_LABELS,
  alliesOf,
  enemiesOf,
  teamOf,
} from '@/game/engine';
import { CARDS } from '@/game/cards';
import { SCENARIO_LABELS } from '@/game/scenarios';
import { deckToCardList, loadDeck } from '@/game/deckStore';
import { loadPrefs, savePrefs } from '@/game/matchPrefs';
import { emailForSide, nameForSide, namesOf, parseState, saveMatchState, sideForSeat } from '@/game/online';
import { saveMatchState as saveLegacyMatchState } from '@/game/legacyOnline';
import { fetchProfile, recordMatchResult, recordResult } from '@/game/profile';
import { recordFieldMatchStats } from '@/game/fieldStats';
import { recordMatchUsage } from '@/game/favorites';
import { loadActiveDeck } from '@/game/deckApi';
import { useAuth } from '@/lib/AuthContext';
import MatchHud from '@/components/game/MatchHud';
import HomeStatus from '@/components/game/HomeStatus';
import GridBoard from '@/components/game/GridBoard';
import ActionBar from '@/components/game/ActionBar';
import LogPanel from '@/components/game/LogPanel';
import HandRail from '@/components/game/HandRail';
import RulesDialog from '@/components/game/RulesDialog';
import PauseMenu from '@/components/game/PauseMenu';
import GameOverOverlay from '@/components/game/GameOverOverlay';
import MatchSetup from '@/components/game/MatchSetup';
import OnlineLobby from '@/components/game/OnlineLobby';
import SupabaseOnlineLobby from '@/components/game/SupabaseOnlineLobby';
import LegacyOnlineLobby from '@/components/game/LegacyOnlineLobby';
import supabaseOnlineMatch from '@/game/supabaseOnlineMatch';
import supabaseOnlineDuel from '@/game/supabaseOnlineDuel';
import MatchChat from '@/components/game/MatchChat';
import TargetCard from '@/components/game/TargetCard';
import ControllerHint from '@/components/game/ControllerHint';
import useGamepad from '@/hooks/useGamepad';
import AudioManager from '@/components/AudioManager';
import { playSfx } from '@/game/sfx';

export default function Play() {
  const { user, isAuthenticated } = useAuth();
  const [deckList, setDeckList] = useState(() => deckToCardList(loadDeck()));
  const [prefs, setPrefs] = useState(() => loadPrefs());
  const searchParams = new URLSearchParams(window.location.search);
  const lobbyCode = searchParams.get('lobby');
  const tournamentId = searchParams.get('tournament') || '';
  const lobbyModeParam = searchParams.get('lobbyMode') || '';
  const lobbyVariantParam = searchParams.get('lobbyVariant') || '';
  const [stage, setStage] = useState(() => {
    if (lobbyCode || tournamentId) return 'lobby';
    const go = new URLSearchParams(window.location.search).get('go') === '1';
    if (!go) return 'setup';
    return loadPrefs().mode === 'online' ? 'lobby' : 'game';
  });
  const [localState, dispatchLocal] = useReducer(
    gameReducer,
    {
      deck: deckList,
      mode: prefs.mode,
      variant: prefs.variant,
      size: prefs.size,
      players: prefs.players,
      difficulty: prefs.difficulty,
      scenario: prefs.scenario,
      map: prefs.map,
    },
    createGame
  );
  const [match, setMatch] = useState(null);
  const [supabaseUser, setSupabaseUser] = useState(null);
  const [lobbyPreview, setLobbyPreview] = useState(null);
  const [lobbyLookupDone, setLobbyLookupDone] = useState(!lobbyCode);
  const onlineActionRef = useRef(false);
  const [onlineState, setOnlineState] = useState(null);
  const [selection, setSelection] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const statsRef = useRef(false);
  const usageMatchIdRef = useRef(globalThis.crypto?.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const n = Math.random() * 16 | 0; return (c === 'x' ? n : (n & 3 | 8)).toString(16); }));

  const online = stage === 'game' && !!match && !!onlineState;
  const state = online ? onlineState : localState;
  const onlineEmail = supabaseUser?.email || user?.email;
  const mySide = online ? match?.__supabaseSide || sideForSeat(match, onlineEmail) : null;
  const spectating = online && !mySide;
  const canUseOnline = isAuthenticated || !!supabaseUser;
  const requestedLobbyMode = lobbyPreview?.mode || lobbyModeParam || (['teams', 'assassins', 'ffa'].includes(prefs.variant) ? prefs.variant : 'duel');
  const useMultiModeLobby = !!tournamentId || !!lobbyPreview?.tournament_id || ['teams', 'assassins', 'ffa'].includes(requestedLobbyMode);
  const homeSide = online ? mySide || 'player' : 'player';
  const allySides = alliesOf(state, homeSide);
  const enemySides = enemiesOf(state, homeSide);
  const aiSides = state.ai || (state.mode === 'solo' ? ['bot'] : []);
  const me = online ? mySide : state.mode === 'local' ? state.turn : 'player';
  const railOwner = online ? mySide || state.turn : state.mode === 'local' ? state.turn : 'player';
  const viewerSide = online ? mySide : 'player';
  const canAct =
    !state.winner &&
    (online ? !!mySide && state.turn === mySide : state.mode === 'local' ? true : state.turn === 'player');
  const deckSize = useMemo(() => deckList.reduce((sum, [, count]) => sum + count, 0), [deckList]);
  const opponentName = online
    ? mySide
      ? state.variant === 'assassins'
        ? who(state, state.winner || state.turn)
        : enemiesOf(state, mySide)
            .map((side) => nameForSide(match, side) || who(state, side))
            .join(' & ')
      : 'Spectator'
    : state.variant === 'ffa'
      ? 'Free-for-all'
      : 'Practice Bot';

  // A Supabase session enables the server-authoritative duel path independently of legacy Base44 auth.
  useEffect(() => {
    let active = true;
    supabaseOnlineMatch.getUser().then((next) => { if (active) setSupabaseUser(next); }).catch(() => { if (active) setSupabaseUser(null); });
    return () => { active = false; };
  }, []);

  // Resolve a shared lobby code before selecting the correct duel or multi-mode lobby flow.
  useEffect(() => {
    if (!supabaseUser || !lobbyCode) {
      setLobbyPreview(null);
      setLobbyLookupDone(true);
      return undefined;
    }
    let active = true;
    setLobbyPreview(null);
    setLobbyLookupDone(false);
    supabaseOnlineMatch.getLobbyByCode(lobbyCode)
      .then((preview) => { if (active) setLobbyPreview(preview); })
      .catch((error) => { if (active) console.error('Could not resolve shared lobby code:', error); })
      .finally(() => { if (active) setLobbyLookupDone(true); });
    return () => { active = false; };
  }, [supabaseUser?.id, lobbyCode]);

  // Account preferences set the defaults on the New match screen.
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    fetchProfile(user).then((profile) => {
      if (cancelled || !profile) return;
      const stored = loadPrefs();
      const next = {
        ...stored,
        mode:
          stored.variant === 'teams' || stored.variant === 'assassins' || stored.variant === 'ffa'
            ? stored.mode
            : profile.default_mode || stored.mode,
        difficulty: profile.default_difficulty || stored.difficulty,
      };
      setPrefs(next);
      savePrefs(next);
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  // The deck marked active on the account overrides the one saved in this browser.
  useEffect(() => {
    if (!user?.email) return undefined;
    let cancelled = false;
    loadActiveDeck(user)
      .then((list) => {
        if (!cancelled && list?.length) setDeckList(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  // AI sides: the bot in solo, three of them in a 2v2 (a paused match holds them)
  useEffect(() => {
    if (online || paused || state.winner || !aiSides.includes(state.turn)) return undefined;
    const timer = setTimeout(() => dispatchLocal({ type: 'BOT_STEP' }), 470);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, online, paused]);

  // Online lobby bots are stepped by the host only, then their state is submitted atomically.
  useEffect(() => {
    if (!online || match?.host_email !== onlineEmail || state.winner || !aiSides.includes(state.turn)) return undefined;
    const timer = setTimeout(() => {
      const next = applyAction(state, { type: 'BOT_STEP' });
      if (next === state) return;
      if (match.__supabase) {
        if (onlineActionRef.current) return;
        onlineActionRef.current = true;
        setOnlineState(next);
        saveMatchState(match.id, next)
          .then((saved) => {
            const savedState = parseState(saved?.game_state);
            if (savedState) setOnlineState(savedState);
            if (saved) setMatch({ ...saved, __supabase: true, __supabaseSide: 'player' });
          })
          .catch((error) => console.error('Online bot turn failed:', error))
          .finally(() => { onlineActionRef.current = false; });
      } else {
        next.seq = (state.seq || 0) + 1;
        setOnlineState(next);
        saveLegacyMatchState(match.id, next, next.winner ? emailForSide(match, next.winner) : null).catch(() => {});
      }
    }, 470);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, online, match?.id, match?.host_email, match?.__supabase, match?.__serverAuthority, onlineEmail]);

  // Existing trusted 1v1 duels keep their server-validated action path; multi-mode matches use the RPC state projection.
  useEffect(() => {
    if (!online || !match?.__supabase || state.winner) return undefined;
    let cancelled = false;
    const refresh = async () => {
      try {
        if (match.__serverAuthority) {
          const result = await supabaseOnlineDuel.getMatch(match.id);
          if (cancelled || !result?.state) return;
          setMatch({ ...result.match, __supabase: true, __serverAuthority: true, __supabaseSide: result.side });
          setOnlineState((current) => (result.state.seq >= (current?.seq || 0) ? result.state : current));
          return;
        }
        const result = await supabaseOnlineMatch.getMatchState(match.id);
        const incoming = parseState(result?.game_state);
        if (cancelled || !incoming) return;
        setMatch({ ...result, __supabase: true, __supabaseSide: sideForSeat(result, onlineEmail) });
        setOnlineState((current) => (incoming.seq >= (current?.seq || 0) ? incoming : current));
      } catch (error) { console.error('Refresh online match failed:', error); }
    };
    const timer = setInterval(refresh, 1600);
    return () => { cancelled = true; clearInterval(timer); };
  }, [online, match?.id, match?.__supabase, match?.__serverAuthority, state.winner, onlineEmail]);

  // Opponent's moves in a legacy Base44 online match.
  useEffect(() => {
    if (!online || match?.__supabase) return undefined;
    const unsubscribe = db.entities.Match.subscribe((event) => {
      if (event.type !== 'update' || event.data?.id !== match.id) return;
      const incoming = parseState(event.data.game_state);
      if (!incoming) return;
      setOnlineState((current) => (incoming.seq >= (current?.seq || 0) ? incoming : current));
    });
    return unsubscribe;
  }, [online, match?.id]);

  useEffect(() => {
    setSelection(null);
  }, [state.turn, state.winner]);

  useEffect(() => {
    if (!state.winner || statsRef.current) return;
    if (isAuthenticated && user?.id && (!online || !!mySide)) {
      const usageSide = online ? mySide : 'player';
      const fieldMatchId = online && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(match?.id || '') ? match.id : usageMatchIdRef.current;
      const fieldStats = state.fieldStats?.[usageSide] || {};
      recordFieldMatchStats(user, {
        matchId: fieldMatchId,
        unitsDeployed: fieldStats.unitsDeployed || 0,
        unitsOverloaded: fieldStats.unitsOverloaded || 0,
        turns: state.turnNumber || 0,
      }).catch((error) => console.error('Could not record field statistics:', error));
      const onlineMatchId = online && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(match?.id || '') ? match.id : null;
      recordMatchUsage(user, { matchId: onlineMatchId || usageMatchIdRef.current, deckCards: state.deckLists?.[usageSide] || deckList, cardCounts: state.cardUsage?.[usageSide] || {}, mode: state.variant || state.mode })
        .catch((error) => console.error('Could not record match usage:', error));
    }
    if (online && match?.__supabase) {
      if (!mySide) return;
      statsRef.current = true;
      const record = match.__serverAuthority
        ? supabaseOnlineDuel.getMatch(match.id)
        : supabaseOnlineMatch.recordFinishedResult(match.id);
      record.catch((error) => console.error('Retry online match result recording failed:', error));
      return;
    }
    if (!isAuthenticated) return;
    statsRef.current = true;
    if (online) {
      if (!mySide) return;
      const won = teamOf(state, state.winner) === teamOf(state, mySide);
      recordResult(user, won);
      recordMatchResult(user, {
        opponentEmail: enemiesOf(state, mySide)
          .map((side) => emailForSide(match, side))
          .filter(Boolean)
          .join(','),
        opponentName,
        teammateEmails: alliesOf(state, mySide)
          .filter((side) => side !== mySide)
          .map((side) => emailForSide(match, side))
          .filter(Boolean)
          .join(','),
        unitsDestroyed: state.unitKills?.[mySide] || 0,
        won,
        mode: 'online',
        variant: state.variant,
        scenario: state.scenario,
        difficulty: state.difficulty,
        turns: state.turnNumber,
        mapId: state.mapId && state.mapId !== 'open' ? state.mapId : null,
      });
    } else if (
      state.mode === 'solo' ||
      state.mode === 'teams' ||
      state.mode === 'assassins' ||
      state.mode === 'ffa'
    ) {
      const soloWin = state.variant === 'assassins' || state.variant === 'ffa';
      const won = soloWin ? state.winner === 'player' : teamOf(state, state.winner) === 'lime';
      recordResult(user, won);
      recordMatchResult(user, {
        opponentEmail: state.mode === 'teams' ? 'team' : 'bot',
        opponentName: state.mode === 'teams' ? 'Rose team' : 'Practice Bot',
        unitsDestroyed: state.unitKills?.player || 0,
        won,
        mode: 'solo',
        variant: state.variant,
        scenario: state.scenario,
        difficulty: state.difficulty,
        turns: state.turnNumber,
        mapId: state.mapId && state.mapId !== 'open' ? state.mapId : null,
      });
    }
  }, [state.winner, state.mode, online, mySide, user, isAuthenticated, match, opponentName]);

  // Match sting: win or loss (spectators stay quiet).
  useEffect(() => {
    if (!state.winner || spectating) return;
    const won = online
      ? !!mySide && teamOf(state, state.winner) === teamOf(state, mySide)
      : state.mode === 'local'
        ? true
        : state.mode === 'teams'
          ? teamOf(state, state.winner) === 'lime'
          : state.winner === 'player';
    playSfx(won ? 'victory' : 'defeat');
  }, [state.winner, state.mode, online, mySide, spectating]);

  const act = useCallback(
    (action) => {
      const next = applyAction(state, action);
      // An action the engine refuses leaves the state untouched.
      if (next === state) {
        playSfx('error');
        return;
      }
      if (online && match?.__supabase && match.__serverAuthority) {
        if (onlineActionRef.current) return;
        onlineActionRef.current = true;
        supabaseOnlineDuel.submitAction(match.id, action, Number(state.seq || 0))
          .then((result) => {
            if (result?.state) {
              setMatch({ ...result.match, __supabase: true, __serverAuthority: true, __supabaseSide: result.side });
              setOnlineState(result.state);
            }
          })
          .catch(async (error) => {
            playSfx('error');
            console.error('Trusted online duel action failed:', error);
            try {
              const latest = await supabaseOnlineDuel.getMatch(match.id);
              if (latest?.state) setOnlineState(latest.state);
            } catch (refreshError) { console.error('Could not refresh online duel:', refreshError); }
          })
          .finally(() => { onlineActionRef.current = false; });
        return;
      }
      if (online && match?.__supabase) {
        if (onlineActionRef.current) return;
        onlineActionRef.current = true;
        setOnlineState(next);
        saveMatchState(match.id, next)
          .then((saved) => {
            const savedState = parseState(saved?.game_state);
            if (savedState) setOnlineState(savedState);
            if (saved) setMatch({ ...saved, __supabase: true, __supabaseSide: sideForSeat(saved, onlineEmail) });
          })
          .catch(async (error) => {
            playSfx('error');
            console.error('Online match action failed:', error);
            try {
              const latest = await supabaseOnlineMatch.getMatchState(match.id);
              const latestState = parseState(latest?.game_state);
              if (latestState) setOnlineState(latestState);
              setMatch({ ...latest, __supabase: true, __supabaseSide: sideForSeat(latest, onlineEmail) });
            } catch (refreshError) { console.error('Could not refresh online match:', refreshError); }
          })
          .finally(() => { onlineActionRef.current = false; });
        return;
      }
      if (online) {
        next.seq = (state.seq || 0) + 1;
        setOnlineState(next);
        const winnerEmail = next.winner ? emailForSide(match, next.winner) : null;
        saveLegacyMatchState(match.id, next, winnerEmail).catch(() => {});
        return;
      }
      dispatchLocal(action);
    },
    [state, online, match]
  );

  const view = useMemo(() => {
    const markers = new Map();
    const opener =
      state.mode === 'local' || state.mode === 'online'
        ? `${who(state, state.turn)}'s turn`
        : state.turn === 'player'
          ? 'Your turn'
          : `${who(state, state.turn)}'s turn`;
    const opening = `${opener} — play a card, or select a Unit to move and attack.`;
    let hint = opening;
    let selectedObj = null;

    if (selection?.kind === 'object') {
      const obj = state.objects.find((o) => o.uid === selection.uid);
      if (obj && obj.owner === me) {
        selectedObj = obj;
        markers.set(key(obj.row, obj.col), { selected: true });

        if (
          obj.kind === 'unit' &&
          (!obj.moved || (obj.props.includes('Zoomer') && (obj.movesThisTurn || 0) < 2)) &&
          !obj.deactivated
        ) {
          for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
              if (!dr && !dc) continue;
              const row = obj.row + dr;
              const col = obj.col + dc;
              if (canMoveTo(state, obj, row, col)) markers.set(key(row, col), { highlight: 'move' });
            }
          }
        }

        if (!obj.attacked && !obj.deactivated) {
          attackTargets(state, obj).forEach((t) => {
            markers.set(key(t.row, t.col), { highlight: 'attack', target: t });
          });
        }

        if (obj.kind === 'unit') {
          hint = obj.props.includes('Zoomer')
            ? `${obj.name} — can move twice in one straight line; red nodes are attacks.`
            : `${obj.name} — glow-lime nodes are moves, red nodes are attacks.`;
        } else if (obj.kind === 'infrastructure') {
          hint = `${obj.name} — immobile. Strike an adjacent red target.`;
        } else {
          hint = `${obj.name} — Generator, producing +${obj.bonus} Voltage each turn.`;
        }
      }
    } else if (selection?.kind === 'card') {
      const cardId = state.hand[me]?.[selection.index];
      const card = CARDS[cardId];
      if (card) {
        if (card.type === 'Command') {
          if (card.effect === 'lightspeed') {
            if (selection.step === 2 && selection.firstTarget) {
              const mover = unitAt(state, selection.firstTarget.row, selection.firstTarget.col);
              if (mover) {
                for (let row = 0; row < (state.rows || SIZE); row += 1) {
                  for (let col = 0; col < (state.cols || SIZE); col += 1) {
                    if (canLightspeedTo(state, mover, row, col)) markers.set(key(row, col), { highlight: 'target' });
                  }
                }
              }
              hint = `${card.name} — choose an unoccupied Node along a clear straight line.`;
            } else {
              state.objects.filter((obj) => obj.owner === me && obj.kind === 'unit' && !obj.pilotedBy).forEach((obj) => {
                markers.set(key(obj.row, obj.col), { highlight: 'target' });
              });
              hint = `${card.name} — choose a friendly Unit to move.`;
            }
          } else if (card.effect === 'dismount') {
            if (selection.step === 2 && selection.firstTarget) {
              const pilot = unitAt(state, selection.firstTarget.row, selection.firstTarget.col);
              if (pilot) {
                for (let dr = -1; dr <= 1; dr += 1) {
                  for (let dc = -1; dc <= 1; dc += 1) {
                    if (!dr && !dc) continue;
                    const row = pilot.row + dr;
                    const col = pilot.col + dc;
                    if (canDismountTo(state, pilot, row, col)) markers.set(key(row, col), { highlight: 'target' });
                  }
                }
              }
              hint = `${card.name} — choose an adjacent empty Node for the piloted Unit.`;
            } else {
              state.objects.filter((obj) => obj.owner === me && obj.kind === 'unit' && obj.pilotedUid && !obj.pilotedBy).forEach((obj) => {
                markers.set(key(obj.row, obj.col), { highlight: 'target' });
              });
              hint = `${card.name} — choose a Pilot carrying another Unit.`;
            }
          } else if (card.effect === 'divertpower') {
            if (selection.step === 2 && selection.firstTarget) {
              state.objects.filter((obj) => obj.owner === me && obj.kind === 'unit' && obj.deactivated).forEach((obj) => {
                markers.set(key(obj.row, obj.col), { highlight: 'target' });
              });
              const first = state.objects.find((obj) => obj.owner === me && obj.kind === 'unit' && obj.row === selection.firstTarget.row && obj.col === selection.firstTarget.col);
              if (first) markers.set(key(first.row, first.col), { highlight: 'target', selected: true });
              hint = `${card.name} — now choose a friendly Unit to reactivate.`;
            } else {
              state.objects.filter((obj) => obj.owner === me && obj.kind === 'unit' && !obj.deactivated).forEach((obj) => {
                markers.set(key(obj.row, obj.col), { highlight: 'target' });
              });
              hint = `${card.name} — choose a friendly Unit to deactivate.`;
            }
          } else {
            for (let row = 0; row < (state.rows || SIZE); row += 1) {
              for (let col = 0; col < (state.cols || SIZE); col += 1) {
                if (commandTargetOk(state, me, card.id, row, col)) markers.set(key(row, col), { highlight: 'target' });
              }
            }
            hint = `${card.name} — choose its target.`;
          }
        } else if (card.type === 'Generator') {
          state.objects
            .filter((o) => o.owner === me && (o.kind === 'unit' || o.kind === 'infrastructure'))
            .forEach((o) => {
              if (!generatorAt(state, o.row, o.col)) markers.set(key(o.row, o.col), { highlight: 'deploy' });
            });
          hint = `${card.name} — place it on a Node you already occupy.`;
        } else {
          for (let row = 0; row < (state.rows || SIZE); row += 1) {
            for (let col = 0; col < (state.cols || SIZE); col += 1) {
              if (canDeploy(state, me, row, col, card)) markers.set(key(row, col), { highlight: 'deploy' });
            }
          }
          hint = `${card.name} — deploy to a highlighted Node near your line.`;
        }
      }
    }

    if (!canAct) {
      hint = online
        ? spectating
          ? `Spectating \u2014 ${who(state, state.turn)}'s turn.`
          : `${who(state, state.turn)}'s turn\u2026`
        : `${who(state, state.turn)} is resolving its turn\u2026`;
    }

    return { markers, hint, selectedObj };
  }, [state, selection, canAct, me, online, opponentName, spectating]);

  function handleNode(row, col, clickedObjectUid = null) {
    if (!canAct) return;
    const marker = view.markers.get(key(row, col)) || {};

    if (selection?.kind === 'card') {
      const card = CARDS[state.hand[me]?.[selection.index]];
      if (!card) {
        setSelection(null);
        return;
      }
      if (card.effect === 'lightspeed') {
        if (marker.highlight !== 'target') return;
        if (selection.step === 2 && selection.firstTarget) {
          act({
            type: 'PLAY', owner: me, handIndex: selection.index,
            row: selection.firstTarget.row, col: selection.firstTarget.col,
            secondRow: row, secondCol: col,
          });
          setSelection(null);
        } else {
          setSelection({ ...selection, step: 2, firstTarget: { row, col } });
        }
        return;
      }
      if (card.effect === 'dismount') {
        if (marker.highlight !== 'target') return;
        if (selection.step === 2 && selection.firstTarget) {
          act({
            type: 'PLAY', owner: me, handIndex: selection.index,
            row: selection.firstTarget.row, col: selection.firstTarget.col,
            secondRow: row, secondCol: col,
          });
          setSelection(null);
        } else {
          setSelection({ ...selection, step: 2, firstTarget: { row, col } });
        }
        return;
      }
      if (card.effect === 'divertpower') {
        if (marker.highlight !== 'target') return;
        if (selection.step === 2 && selection.firstTarget) {
          act({
            type: 'PLAY', owner: me, handIndex: selection.index,
            row: selection.firstTarget.row, col: selection.firstTarget.col,
            secondRow: row, secondCol: col,
          });
          setSelection(null);
        } else {
          setSelection({ ...selection, step: 2, firstTarget: { row, col } });
        }
        return;
      }
      const legal = card.type === 'Command' ? marker.highlight === 'target' : marker.highlight === 'deploy';
      if (legal) {
        act({ type: 'PLAY', owner: me, handIndex: selection.index, row, col });
        setSelection(null);
      }
      return;
    }

    if (selection?.kind === 'object') {
      if (marker.highlight === 'attack' && marker.target) {
        act({ type: 'ATTACK', owner: me, uid: selection.uid, target: marker.target });
        return;
      }
      if (marker.highlight === 'move') {
        act({ type: 'MOVE', owner: me, uid: selection.uid, row, col });
        setSelection(null);
        return;
      }
      if (marker.selected) {
        setSelection(null);
        return;
      }
    }

    // Resolve the exact object rendered in the clicked tile. Coordinate lookups can
    // be ambiguous when multiple object records share a node (for example, pilots).
    const obj = clickedObjectUid
      ? state.objects.find((entry) => entry.uid === clickedObjectUid)
      : unitAt(state, row, col) || generatorAt(state, row, col);
    if (obj && obj.row === row && obj.col === col && obj.owner === me) {
      setSelection({ kind: 'object', uid: obj.uid });
    }
    else setSelection(null);
  }

  function handleCard(index) {
    if (!canAct) return;
    const card = CARDS[state.hand[me]?.[index]];
    if (!card || card.cost > state.voltage[me]) return;
    setSelection({ kind: 'card', index, step: 1 });
  }

  // ---- Controller input --------------------------------------------------
  const rows = state.rows || SIZE;
  const cols = state.cols || SIZE;
  const [cursor, setCursor] = useState(null);
  const startNode = useMemo(() => {
    const home = state.homes?.[me];
    return home ? { row: home.row, col: home.col } : { row: Math.floor(rows / 2), col: Math.floor(cols / 2) };
  }, [state.homes, me, rows, cols]);
  const focusNode = cursor && cursor.row < rows && cursor.col < cols ? cursor : startNode;

  function handleController(action) {
    const deltas = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
    const delta = deltas[action];
    if (delta) {
      setCursor({
        row: Math.min(rows - 1, Math.max(0, focusNode.row + delta[0])),
        col: Math.min(cols - 1, Math.max(0, focusNode.col + delta[1])),
      });
      return;
    }
    if (action === 'confirm') {
      handleNode(focusNode.row, focusNode.col);
      return;
    }
    if (action === 'cancel') {
      setSelection(null);
      return;
    }
    if (!canAct) return;
    if (action === 'endTurn') {
      act({ type: 'END_TURN', owner: me });
      return;
    }
    if (action === 'supercharge') {
      if (view.selectedObj?.kind === 'unit') act({ type: 'SUPERCHARGE', owner: me, uid: view.selectedObj.uid });
      return;
    }
    const hand = state.hand[me] || [];
    if (hand.length && (action === 'nextCard' || action === 'prevCard')) {
      const step = action === 'nextCard' ? 1 : -1;
      const from = selection?.kind === 'card' ? selection.index : action === 'nextCard' ? -1 : 0;
      handleCard((from + step + hand.length) % hand.length);
    }
  }

  const controller = useGamepad(handleController);

  // A card picked with the controller drops the cursor on the nearest legal node.
  useEffect(() => {
    if (!controller.connected || selection?.kind !== 'card') return;
    const targets = [...view.markers.entries()]
      .filter(([, marker]) => marker.highlight)
      .map(([node]) => {
        const [row, col] = node.split(',').map(Number);
        return { row, col };
      });
    if (!targets.length) return;
    const spread = (node) => Math.abs(node.row - focusNode.row) + Math.abs(node.col - focusNode.col);
    setCursor(targets.reduce((best, node) => (spread(node) < spread(best) ? node : best)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, controller.connected]);

  // Keep the cursor and the picked card on screen on phones and big boards.
  useEffect(() => {
    if (!controller.connected) return;
    document
      .querySelector(`[data-node="${focusNode.row},${focusNode.col}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [controller.connected, focusNode.row, focusNode.col]);

  useEffect(() => {
    if (!controller.connected || selection?.kind !== 'card') return;
    document.querySelector(`[data-card="${selection.index}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [controller.connected, selection]);

  function startMatch(next) {
    setPaused(false);
    if (next.mode === 'online') {
      if (!canUseOnline) return;
      setPrefs(next);
      setStage('lobby');
      return;
    }
    setPrefs(next);
    savePrefs(next);
    statsRef.current = false;
    setMatch(null);
    setOnlineState(null);
    setSelection(null);
    setStage('game');
    dispatchLocal({
      type: 'NEW_GAME',
      deck: deckList,
      mode: next.mode,
      variant: next.variant,
      size: next.size,
      players: next.players,
      difficulty: next.difficulty,
      scenario: next.scenario,
      map: next.map,
    });
  }

  const enterMatch = useCallback(({ match: record, state: nextState }) => {
    statsRef.current = false;
    setPaused(false);
    setMatch({ ...record, __serverAuthority: nextState?.serverAuthority === 'supabase-v1' });
    setOnlineState(nextState);
    setSelection(null);
    setStage('game');
  }, []);

  function toSetup() {
    // Only the host closes a match; guests and spectators simply leave the table.
    if (match?.id && mySide === 'player' && !match.__supabase) {
      db.entities.Match.update(match.id, { status: 'finished' }).catch(() => {});
    }
    if (match?.id && match.__supabase && !match.__serverAuthority) {
      supabaseOnlineMatch.leaveLobby(match, supabaseUser || user).catch((error) => console.error('Could not leave match:', error));
    }
    statsRef.current = false;
    setMatch(null);
    setOnlineState(null);
    setSelection(null);
    setStage('setup');
  }

  function handleNew() {
    setPaused(false);
    if (online) {
      toSetup();
      return;
    }
    statsRef.current = false;
    setSelection(null);
    dispatchLocal({
      type: 'NEW_GAME',
      deck: deckList,
      mode: state.mode,
      variant: state.variant,
      size: state.size,
      players: state.sides?.length,
      difficulty: state.difficulty,
      scenario: state.scenario,
      map: state.mapId || 'open',
    });
  }

  if (stage === 'setup') {
    return (
      <div className="min-h-screen bg-background">
        <AudioManager track="lobby" />
        <MatchSetup
          prefs={prefs}
          deckSize={deckSize}
          isAuthenticated={canUseOnline}
          onStart={startMatch}
          onOpenRules={() => setRulesOpen(true)}
        />
        {rulesOpen && <RulesDialog onClose={() => setRulesOpen(false)} />}
      </div>
    );
  }

  if (stage === 'lobby') {
    return (
      <div className="min-h-screen bg-background">
        <AudioManager track="lobby" />
        {supabaseUser ? (
          lobbyCode && !lobbyLookupDone ? (
            <div className="mx-auto max-w-xl px-6 py-20 text-center text-sm text-muted-foreground">Resolving lobby code…</div>
          ) : useMultiModeLobby ? (
            <OnlineLobby
              user={supabaseUser}
              deckList={deckList}
              scenario={prefs.scenario}
              variant={lobbyPreview?.variant || lobbyVariantParam || prefs.variant}
              players={prefs.players}
              map={prefs.map}
              initialCode={lobbyCode || ''}
              initialTournamentId={tournamentId}
              onEnter={enterMatch}
              onCancel={toSetup}
            />
          ) : (
            <SupabaseOnlineLobby
              deckList={deckList}
              scenario={prefs.scenario}
              variant={lobbyVariantParam || prefs.variant}
              map={prefs.map}
              initialCode={lobbyCode || ''}
              onEnter={enterMatch}
              onCancel={toSetup}
            />
          )
        ) : <LegacyOnlineLobby
          user={user}
          deckList={deckList}
          scenario={prefs.scenario}
          variant={prefs.variant}
          players={prefs.players}
          map={prefs.map}
          initialCode={lobbyCode || ''}
          initialTournamentId={tournamentId}
          onEnter={enterMatch}
          onCancel={toSetup}
        />}
      </div>
    );
  }

  const scenarioTag =
    state.scenario && state.scenario !== 'standard' ? ` \u00b7 ${SCENARIO_LABELS[state.scenario]}` : '';
  const variantTag = online
    ? ''
    : state.variant === 'control'
      ? 'Control'
      : state.variant === 'assassins'
        ? 'Assassins'
        : state.variant === 'ffa'
          ? 'Free-for-all'
          : '';
  const scoreLabel =
    state.variant === 'control'
      ? sidesOf(state)
          .map((side) => `${who(state, side)} ${state.points?.[side] || 0}`)
          .join(' \u00b7 ')
      : null;
  let modeLabel;
  let turnLabel;
  let shortLabel;
  if (online) {
    const kind =
      state.variant === 'assassins'
        ? 'Assassins'
        : state.variant === 'ffa'
          ? 'Free-for-all'
          : state.variant === 'teams'
            ? '2v2'
            : state.variant === 'control'
              ? 'Control'
              : 'Classic';
    modeLabel = spectating ? `Spectating \u00b7 ${kind}` : `Online \u00b7 ${kind}`;
    turnLabel = spectating
      ? `${who(state, state.turn)}'s turn`
      : state.turn === me && !state.winner
        ? 'Your turn'
        : `${who(state, state.turn)}'s turn`;
    shortLabel = spectating ? who(state, state.turn) : state.turn === me && !state.winner ? 'You' : 'Them';
  } else if (state.mode === 'local') {
    modeLabel = 'Local 2P';
    turnLabel = `${who(state, state.turn)}'s turn`;
    shortLabel = state.turn === 'player' ? 'P1' : 'P2';
  } else if (state.mode === 'teams') {
    modeLabel = `2v2 \u00b7 ${DIFFICULTY_LABELS[state.difficulty] || 'Standard'}`;
    turnLabel = state.turn === 'player' ? 'Your turn' : `${who(state, state.turn)}'s turn`;
    shortLabel = state.turn === 'player' ? 'You' : who(state, state.turn);
  } else if (state.variant === 'assassins' || state.variant === 'ffa') {
    modeLabel = `${state.sides.length} players \u00b7 ${DIFFICULTY_LABELS[state.difficulty] || 'Standard'}`;
    turnLabel =
      state.turn === 'player'
        ? 'Your turn'
        : state.variant === 'assassins'
          ? `${who(state, state.turn)} is hunting`
          : `${who(state, state.turn)}'s turn`;
    shortLabel = state.turn === 'player' ? 'You' : who(state, state.turn);
  } else {
    modeLabel = `Bot \u00b7 ${DIFFICULTY_LABELS[state.difficulty] || 'Standard'}`;
    turnLabel = state.turn === 'player' ? 'Your turn' : 'Bot thinking';
    shortLabel = state.turn === 'player' ? 'You' : 'Bot';
  }
  modeLabel = variantTag ? `${variantTag} \u00b7 ${modeLabel}` : modeLabel;
  modeLabel += state.mapName ? ` \u00b7 ${state.mapName}` : '';
  modeLabel += scenarioTag;

  const homeLabels = online ? namesOf(match) : state.names || null;

  // Post-match summary, shown on the result overlay from the viewer's side.
  const mySides = viewerSide ? state.sides.filter((side) => teamOf(state, side) === teamOf(state, viewerSide)) : [];
  const foeSides = viewerSide ? state.sides.filter((side) => teamOf(state, side) !== teamOf(state, viewerSide)) : [];
  const countOf = (sides, kind) => state.objects.filter((o) => sides.includes(o.owner) && o.kind === kind).length;
  const integrityOf = (sides) =>
    sides.length ? Math.max(0, ...sides.map((side) => state.homes[side]?.capacity ?? 0)) : 0;
  const summary = viewerSide
    ? [
        { label: 'Your Home Base', value: `${integrityOf(mySides)}/${state.homeCapacity}`, tone: 'good' },
        { label: 'Enemy Home Base', value: `${integrityOf(foeSides)}/${state.homeCapacity}`, tone: 'bad' },
        { label: 'Units standing', value: `${countOf(mySides, 'unit')} vs ${countOf(foeSides, 'unit')}` },
        { label: 'Generators', value: `${countOf(mySides, 'generator')} vs ${countOf(foeSides, 'generator')}` },
      ]
    : undefined;

  // The winner's surviving Units, listed on the post-match summary.
  const winnerSides = state.winner
    ? state.sides.filter((side) => teamOf(state, side) === teamOf(state, state.winner))
    : [];
  const winnerName = state.winner ? who(state, state.winner) : '';
  const winnerLineup = state.objects
    .filter((o) => winnerSides.includes(o.owner) && o.kind === 'unit' && !o.pilotedBy)
    .map((o) => ({
      uid: o.uid,
      name: o.name,
      amp: Math.max(0, (o.amp || 0) + (o.tempAmp || 0)),
      cap: Math.max(0, o.cap || 0),
      props: o.props || [],
    }))
    .sort((a, b) => b.amp - a.amp || b.cap - a.cap);

  return (
    <div
      className={`min-h-screen overflow-x-hidden bg-background pt-safe ${spectating ? 'pb-10' : 'pb-[190px]'}`}
      data-turn={state.turn}
      data-mode={state.mode}
      data-difficulty={state.difficulty}
      data-winner={state.winner || 'none'}
      data-online={online ? 'true' : 'false'}
    >
      <AudioManager track="game" />
      <MatchHud
        state={state}
        canAct={canAct}
        modeLabel={modeLabel}
        turnLabel={turnLabel}
        shortLabel={shortLabel}
        myTurn={state.turn === me && !state.winner}
        newLabel={online ? 'Leave' : 'New'}
        score={scoreLabel}
        turnSeconds={prefs.turnSeconds}
        turnOnExpire={() => act({ type: 'END_TURN', owner: me })}
        onEndTurn={() => act({ type: 'END_TURN', owner: me })}
        onRestart={handleNew}
        onOpenRules={() => setRulesOpen(true)}
        onSetup={toSetup}
        paused={paused}
        onPause={() => setPaused(true)}
      />

      <div className="mx-auto w-full max-w-6xl px-3 sm:px-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_290px] lg:items-start">
          <div className="space-y-2">
            {controller.connected && <ControllerHint padName={controller.padName} />}
            <div className="space-y-1.5">
              {enemySides.map((side) => (
                <HomeStatus
                  key={side}
                  owner={side}
                  state={state}
                  active={state.turn === side}
                  label={homeLabels?.[side]}
                  viewer={viewerSide}
                  isDeveloper={online && side === mySide && user?.role === 'admin'}
                />
              ))}
            </div>
            <GridBoard
              state={state}
              markers={view.markers}
              onNode={handleNode}
              viewer={viewerSide}
              focus={controller.connected ? focusNode : null}
            />
            <ActionBar
              hint={view.hint}
              selectedObj={view.selectedObj}
              voltage={state.voltage[railOwner]}
              canAct={canAct}
              onSupercharge={(uid) => act({ type: 'SUPERCHARGE', owner: me, uid })}
              onClear={() => setSelection(null)}
            />
            <div className="space-y-1.5">
              {allySides.map((side) => (
                <HomeStatus
                  key={side}
                  owner={side}
                  state={state}
                  active={state.turn === side}
                  label={homeLabels?.[side]}
                  viewer={viewerSide}
                />
              ))}
            </div>
          </div>

          <div className="space-y-3 lg:sticky lg:top-4">
            {state.variant === 'assassins' && (online ? !!mySide : true) && (
              <TargetCard state={state} side={railOwner} />
            )}
            <LogPanel log={state.log} />
            {online && mySide && <MatchChat matchId={match.id} user={supabaseUser || user} />}
          </div>
        </div>
      </div>

      {/* Spectators never see a hand — only what is on the Grid. */}
      {!spectating && (
        <HandRail
          hand={state.hand[railOwner]}
          voltage={state.voltage[railOwner]}
          ownerLabel={
            online || state.mode === 'solo' || state.mode === 'assassins' || state.mode === 'ffa'
              ? null
              : `${who(state, railOwner)}'s hand`
          }
          selection={selection}
          disabled={!canAct}
          onSelect={handleCard}
        />
      )}

      {rulesOpen && <RulesDialog onClose={() => setRulesOpen(false)} />}
      {paused && !state.winner && (
        <PauseMenu
          online={online}
          restartLabel={online ? 'Leave match' : 'Restart'}
          onResume={() => setPaused(false)}
          onOpenRules={() => setRulesOpen(true)}
          onRestart={() => {
            setPaused(false);
            handleNew();
          }}
          onSetup={() => {
            setPaused(false);
            toSetup();
          }}
        />
      )}
      {state.winner && (
        <GameOverOverlay
          winner={state.winner}
          mode={online ? 'local' : state.mode}
          teams={state.variant === 'teams'}
          assassins={state.variant === 'assassins'}
          ffa={state.variant === 'ffa'}
          spectating={spectating}
          won={
            online
              ? !!mySide && teamOf(state, state.winner) === teamOf(state, mySide)
              : state.mode === 'teams'
                ? teamOf(state, state.winner) === 'lime'
                : state.winner === 'player'
          }
          title={
            online
              ? !mySide
                ? `${who(state, state.winner)} wins`
                : teamOf(state, state.winner) === teamOf(state, mySide)
                  ? 'You win'
                  : `${who(state, state.winner)} wins`
              : state.mode === 'teams'
                ? teamOf(state, state.winner) === 'lime'
                  ? 'Lime team wins'
                  : 'Rose team wins'
                : state.variant === 'assassins' || state.variant === 'ffa'
                  ? `${who(state, state.winner)} wins`
                  : undefined
          }
          turnNumber={state.turnNumber}
          summary={summary}
          winnerName={winnerName}
          lineup={winnerLineup}
          seats={state.sides?.length}
          restartLabel={spectating ? 'Back to setup' : undefined}
          onRestart={handleNew}
        />
      )}
    </div>
  );
}