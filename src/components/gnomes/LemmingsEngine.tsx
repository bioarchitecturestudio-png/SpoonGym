import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  WoodlandSpriteEntity,
  SpriteAction,
  GnomePortal,
  GnomeKind,
} from "./gnomeTypes";
import { PixelGnomeSprite } from "./PixelGnomeSprite";
import { PixelHabitatWorkstation } from "./PixelHabitatWorkstation";
import { PixelGnomePortal } from "./PixelGnomePortal";
import { WidgetWindowState } from "../../types/windowLayout";
import { bubbleAudio } from "../../utils/bubbleAudio";
import { useLanguage } from "../../state/useLanguage";
import { useHabitatStore } from "../../state/useHabitatStore";
import { useBeeHiveStore } from "../../state/useBeeHiveStore";

interface LemmingsEngineProps {
  windows: Record<string, WidgetWindowState>;
  enabled: boolean;
  spawnCount?: number;
  onGnomeReachSanctuary?: () => void;
  onTriggerWindowBlast?: (windowId: string, blastType: "acid" | "lava" | "black_matter") => void;
}

const SPRITE_NAMES_EN = [
  "Maya (Worker Bee)",
  "Honey (Worker Bee)",
  "Clover (Worker Bee)",
  "Flora (Worker Bee)",
  "Amber (Worker Bee)",
  "Nectar (Worker Bee)",
  "Pollen (Worker Bee)",
  "Blossom (Worker Bee)",
  "Sunny (Worker Bee)",
  "Goldie (Worker Bee)",
  "Buzz (Worker Bee)",
  "Meadow (Worker Bee)",
];

const SPRITE_NAMES_ES = [
  "Maya (Abeja Obrera)",
  "Melisa (Abeja Obrera)",
  "Flora (Abeja Obrera)",
  "Ámbar (Abeja Obrera)",
  "Aurelia (Abeja Obrera)",
  "Néctar (Abeja Obrera)",
  "Polen (Abeja Obrera)",
  "Dorada (Abeja Obrera)",
  "Zumbido (Abeja Obrera)",
  "Reina (Abeja Guía)",
  "Mielita (Abeja Obrera)",
  "Almendra (Abeja Obrera)",
];

// 7 Honeycomb Nectar Themes for Worker Bees
const CLASSIC_TETRIS_THEMES = [
  { name: "Amber Nectar", hat: "#F59E0B", cloak: "#D97706" },
  { name: "Golden Pollen", hat: "#FBBF24", cloak: "#B45309" },
  { name: "Wildflower Violet", hat: "#A855F7", cloak: "#7E22CE" },
  { name: "Clover Emerald", hat: "#10B981", cloak: "#047857" },
  { name: "Hearth Honey", hat: "#EA580C", cloak: "#C2410C" },
  { name: "Sky Pollen Cyan", hat: "#06B6D4", cloak: "#0284C7" },
  { name: "Sunbeam Blossom", hat: "#EAB308", cloak: "#CA8A04" },
];

export const LemmingsEngine: React.FC<LemmingsEngineProps> = ({
  windows,
  enabled,
  spawnCount,
}) => {
  const { language } = useLanguage();
  const { habitats, triggerHabitatWork, upgradeHabitat, removeHabitat } = useHabitatStore();

  const [sprites, setSprites] = useState<WoodlandSpriteEntity[]>([]);
  const [portal, setPortal] = useState<GnomePortal | null>(null);

  const spritesRef = useRef<WoodlandSpriteEntity[]>([]);
  const portalRef = useRef<GnomePortal | null>(null);
  const windowsRef = useRef<Record<string, WidgetWindowState>>(windows);
  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(performance.now());
  const frameTickRef = useRef<number>(0);
  const portalCycleTimerRef = useRef<number>(0);
  const portalRespawnTimerRef = useRef<number>(0);
  const portalTransitRef = useRef<boolean>(false);
  const portalEvolveCycleRef = useRef<number>(1);

  // Sync windows ref
  useEffect(() => {
    windowsRef.current = windows;
  }, [windows]);

  // Helper to create the single roving portal
  const createSinglePortal = useCallback(
    (cycleIndex: number, specificLocation?: { x: number; y: number }): GnomePortal => {
      const screenW = typeof window !== "undefined" ? window.innerWidth : 1280;
      const screenH = typeof window !== "undefined" ? window.innerHeight : 800;

      let targetX = 0;
      let targetY = 0;

      if (specificLocation) {
        targetX = specificLocation.x;
        targetY = specificLocation.y;
      } else {
        // Diverse roving waypoints: Upper Menu Frame, Window Tops, Screen Edges
        const mode = cycleIndex % 4;
        if (mode === 0) {
          // Upper frame of the window menu!
          targetX = Math.random() * (screenW - 320) + 160;
          targetY = 32;
        } else if (mode === 1) {
          // Near top right / upper frame
          targetX = screenW - 220;
          targetY = 48;
        } else if (mode === 2) {
          // High mid screen between windows
          targetX = screenW * 0.5 + (Math.random() - 0.5) * 200;
          targetY = 120 + Math.random() * 80;
        } else {
          // Upper left near logo
          targetX = 180 + Math.random() * 120;
          targetY = 36;
        }
      }

      const tetrisColor =
        CLASSIC_TETRIS_THEMES[cycleIndex % CLASSIC_TETRIS_THEMES.length].hat;

      return {
        id: `portal_chase_${Date.now()}`,
        x: targetX,
        y: targetY,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.2,
        color: tetrisColor,
        radius: 24,
        pulsePhase: 0,
        usesRemaining: 999,
        maxUses: 999,
        lifetimeMs: 120000,
        createdAt: Date.now(),
        status: "appearing",
        name: language === "es" ? "Portal Cósmico" : "Cosmic Portal",
        gnomesInsideCount: 0,
        totalGnomesTarget: spritesRef.current.length || 3,
        isHeldOpen: false,
      };
    },
    [language]
  );

// 4 Core Worker Bees supporting parametric CAD and craftsmanship
const DIVINE_AGENTS_CONFIG = [
  {
    agentId: "sol",
    nameEn: "Worker Bee Sol",
    nameEs: "Abeja Melífera Sol",
    titleEn: "Golden Pollinator (Φ = 1.618)",
    titleEs: "Polinizadora de la Proporción Áurea (Φ)",
    domain: "golden_ratio" as const,
    aura: "#F59E0B",
    cloak: "#D97706",
  },
  {
    agentId: "hestia",
    nameEn: "Worker Bee Hestia",
    nameEs: "Abeja Melífera Hestia",
    titleEn: "Culinary Ergonomics Specialist",
    titleEs: "Especialista en Ergonomía Culinaria",
    domain: "culinary" as const,
    aura: "#EA580C",
    cloak: "#C2410C",
  },
  {
    agentId: "cael",
    nameEn: "Worker Bee Cael",
    nameEs: "Abeja Melífera Cael",
    titleEn: "Hexagonal CAM & CNC Specialist",
    titleEs: "Especialista CAM Hexagonal & CNC",
    domain: "token_compute" as const,
    aura: "#06B6D4",
    cloak: "#0284C7",
  },
  {
    agentId: "veda",
    nameEn: "Worker Bee Veda",
    nameEs: "Abeja Melífera Veda",
    titleEn: "Timber Grain & Fiber Structural Axis",
    titleEs: "Eje Estructural de Fibras y Madera",
    domain: "bioarchitecture" as const,
    aura: "#10B981",
    cloak: "#059669",
  },
];

  // Helper to spawn a companion
  const createGnome = useCallback(
    (
      id: string,
      startX: number,
      startY: number,
      themeIdx: number,
      stage: number = 1
    ): WoodlandSpriteEntity => {
      const cfg = DIVINE_AGENTS_CONFIG[themeIdx % DIVINE_AGENTS_CONFIG.length];
      const name = language === "es" ? cfg.nameEs : cfg.nameEn;
      const title = language === "es" ? cfg.titleEs : cfg.titleEn;

      return {
        id,
        name,
        title,
        kind: "divine_presence" as GnomeKind,
        evolutionStage: stage,
        evolutionExp: (stage - 1) * 100,
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 0,
        facing: Math.random() > 0.5 ? "right" : "left",
        action: "floater",
        frame: 0,
        speechTimer: 0,
        isGrounded: false,
        hasLeafGlider: true,
        hasSpoon: true,
        hatColor: cfg.aura,
        cloakColor: cfg.cloak,
        eyeColor: "#1B1B1B",
        happiness: 100,
        actionTimer: 200,
        insidePortal: false,
        tetrisTheme: cfg.nameEn,
        divineDomain: cfg.domain,
        divineAuraColor: cfg.aura,
      };
    },
    [language]
  );

  // Initialize gnomes and the single portal
  useEffect(() => {
    if (!enabled) {
      setSprites([]);
      setPortal(null);
      spritesRef.current = [];
      portalRef.current = null;
      return;
    }

    const screenW = typeof window !== "undefined" ? window.innerWidth : 1280;

    // Create initial squad of 4 divine companion agents
    const initialSquad: WoodlandSpriteEntity[] = [
      createGnome("agent_sol", screenW * 0.22, 90, 0, 1),
      createGnome("agent_hestia", screenW * 0.42, 120, 1, 1),
      createGnome("agent_cael", screenW * 0.62, 80, 2, 1),
      createGnome("agent_veda", screenW * 0.82, 110, 3, 1),
    ];

    spritesRef.current = initialSquad;
    setSprites(initialSquad);

    // Create the ONE portal in the window
    const initPortal = createSinglePortal(0, { x: screenW * 0.5, y: 34 });
    initPortal.totalGnomesTarget = initialSquad.length;
    portalRef.current = initPortal;
    setPortal(initPortal);
  }, [enabled, createGnome, createSinglePortal]);

  // Click on a divine companion to trigger assistance HUD & upward boost
  const handleSpriteClick = useCallback((id: string) => {
    bubbleAudio.playSpriteChirp();

    const clickedSprite = spritesRef.current.find((s) => s.id === id);
    if (clickedSprite) {
      window.dispatchEvent(
        new CustomEvent("open-divine-agent-hud", {
          detail: { agentId: clickedSprite.divineDomain || "sol" },
        })
      );
    }

    const curPortal = portalRef.current;
    const targetX = curPortal ? curPortal.x : 640;

    const updated = spritesRef.current.map((s) => {
      if (s.id !== id) return s;

      // Calculate horizontal boost towards portal
      const dir = targetX > s.x ? 1 : -1;
      const boostVx = dir * (1.2 + Math.random() * 0.6);

      return {
        ...s,
        vy: -4.8, // Upward leap to climb up towards upper window menu!
        vx: boostVx,
        isGrounded: false,
        hasLeafGlider: true,
        action: "floater" as SpriteAction,
        clickReactTimer: 60, // visual sparkle burst
        frame: s.frame + 1,
        facing: boostVx > 0 ? ("right" as const) : ("left" as const),
      };
    });

    spritesRef.current = updated;
    setSprites(updated);
  }, []);

  // Spawn additional gnome on external count trigger
  const lastSpawnRef = useRef(spawnCount || 0);
  useEffect(() => {
    if (spawnCount && spawnCount > lastSpawnRef.current && enabled) {
      const screenW = typeof window !== "undefined" ? window.innerWidth : 1280;
      const nextIdx = spritesRef.current.length;
      const newGnome = createGnome(
        `gnome_${Date.now()}`,
        Math.random() * (screenW - 200) + 100,
        50,
        nextIdx,
        1
      );
      const updated = [...spritesRef.current, newGnome];
      spritesRef.current = updated;
      setSprites(updated);
      bubbleAudio.playSpriteChirp();
      lastSpawnRef.current = spawnCount;
    }
  }, [spawnCount, enabled, createGnome]);

  // MAIN GAME & PHYSICS SIMULATION LOOP
  useEffect(() => {
    if (!enabled) return;

    const updatePhysics = (now: number) => {
      const dt = Math.min((now - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = now;
      frameTickRef.current += 1;
      portalCycleTimerRef.current += 1;

      const screenW = typeof window !== "undefined" ? window.innerWidth : 1280;
      const screenH = typeof window !== "undefined" ? window.innerHeight : 800;

      // Environment Bounds
      const minX = 16;
      const maxX = screenW - 24;
      const menuFrameY = 32; // Upper frame of the window menu
      const floorY = screenH - 24;

      const currentWindows = windowsRef.current;

      // Extract window collision surfaces & climbable side ledges
      const windowLedges: {
        x1: number;
        x2: number;
        y: number;
        id: string;
      }[] = [];

      const climbableWalls: {
        x: number;
        y1: number;
        y2: number;
        side: "left" | "right";
        type: "window" | "screen";
      }[] = [
        // Screen left & right vertical climbing walls
        { x: minX + 2, y1: menuFrameY, y2: floorY, side: "left", type: "screen" },
        { x: maxX - 2, y1: menuFrameY, y2: floorY, side: "right", type: "screen" },
      ];

      if (currentWindows) {
        (Object.values(currentWindows) as WidgetWindowState[]).forEach((w) => {
          if (w && w.isVisible) {
            const wH = w.isCollapsed ? 36 : w.height || 360;
            // Top horizontal ledge
            windowLedges.push({
              x1: Math.max(minX, w.x - 4),
              x2: Math.min(maxX, w.x + w.width + 4),
              y: Math.max(menuFrameY, Math.min(floorY - 10, w.y)),
              id: w.id,
            });

            // Vertical climbing edges of each window
            climbableWalls.push({
              x: w.x,
              y1: w.y,
              y2: w.y + wH,
              side: "left",
              type: "window",
            });
            climbableWalls.push({
              x: w.x + w.width,
              y1: w.y,
              y2: w.y + wH,
              side: "right",
              type: "window",
            });
          }
        });
      }

      // 1. UPDATE THE SINGLE ROVING PORTAL
      let currentPortal = portalRef.current;

      if (currentPortal) {
        // Pulse phase
        currentPortal.pulsePhase = (currentPortal.pulsePhase || 0) + 0.05;

        // Transition from appearing -> active
        if (currentPortal.status === "appearing") {
          currentPortal.status = "active";
        }

        // Gentle roving drift if not held open
        if (!currentPortal.isHeldOpen && currentPortal.status === "active") {
          currentPortal.x += currentPortal.vx * (dt * 60);
          currentPortal.y += currentPortal.vy * (dt * 60);

          // Bounce within bounds (including cruising along upper menu bar frame!)
          if (currentPortal.x <= minX + 80 || currentPortal.x >= maxX - 80) {
            currentPortal.vx = -currentPortal.vx;
          }
          if (currentPortal.y <= menuFrameY || currentPortal.y >= screenH * 0.45) {
            currentPortal.vy = -currentPortal.vy;
          }

          // Periodically shift location target to keep gnomes actively chasing
          if (portalCycleTimerRef.current % 900 === 0) {
            currentPortal.vx = (Math.random() - 0.5) * 0.5;
            currentPortal.vy = (Math.random() - 0.5) * 0.3;
          }
        }
      }

      // Check if all gnomes are in portal and transit delay is active
      if (portalTransitRef.current) {
        portalRespawnTimerRef.current += 1;

        // Delay elapsed (~2.5 - 3 seconds): open the NEW portal and emerge upgraded!
        if (portalRespawnTimerRef.current > 150) {
          portalTransitRef.current = false;
          portalRespawnTimerRef.current = 0;
          portalEvolveCycleRef.current += 1;
          const newCycle = portalEvolveCycleRef.current;

          // Open NEW portal at a fresh position
          const newPortal = createSinglePortal(newCycle);
          newPortal.totalGnomesTarget = spritesRef.current.length;
          currentPortal = newPortal;
          portalRef.current = newPortal;
          setPortal(newPortal);

          bubbleAudio.playPortalWarp();
          bubbleAudio.playLevelUp ? bubbleAudio.playLevelUp() : bubbleAudio.playGnomeCelebrate();

          // All gnomes emerge from the new portal upgraded with new Classic Tetris clothes!
          const evolvedSprites = spritesRef.current.map((s, idx) => {
            const nextStage = (s.evolutionStage || 1) + 1;
            const tetrisTheme =
              CLASSIC_TETRIS_THEMES[(newCycle + idx) % CLASSIC_TETRIS_THEMES.length];

            return {
              ...s,
              insidePortal: false,
              x: newPortal.x + (Math.random() - 0.5) * 30,
              y: newPortal.y + 10,
              vx: (Math.random() - 0.5) * 2.2,
              vy: -2.5, // Pop out of portal
              isGrounded: false,
              hasLeafGlider: true,
              action: "floater" as SpriteAction,
              evolutionStage: nextStage,
              evolutionExp: (s.evolutionExp || 0) + 100,
              title: `Lvl ${nextStage} ${tetrisTheme.name.split(" ")[0]} Master`,
              hatColor: tetrisTheme.hat,
              cloakColor: tetrisTheme.cloak,
              tetrisTheme: tetrisTheme.name,
              clickReactTimer: 30,
            };
          });

          spritesRef.current = evolvedSprites;
          setSprites(evolvedSprites);
        }

        // Return early while in transit
        requestRef.current = requestAnimationFrame(updatePhysics);
        return;
      }

      // 2. ADVANCE GNOMES & PORTAL CHASING AI
      const pX = currentPortal ? currentPortal.x : screenW / 2;
      const pY = currentPortal ? currentPortal.y : menuFrameY;
      const isPortalOpen = currentPortal?.isHeldOpen ?? false;

      let newlyEnteredCount = 0;
      let portalShouldOpen = isPortalOpen;

      const nextSprites = spritesRef.current.map((sprite) => {
        // If already inside portal, remain tucked away
        if (sprite.insidePortal) {
          return sprite;
        }

        let {
          x,
          y,
          vx,
          vy,
          facing,
          action,
          frame,
          isGrounded,
          hasLeafGlider,
          clickReactTimer = 0,
          actionTimer,
        } = sprite;

        // Frame animation tick
        if (frameTickRef.current % 8 === 0) {
          frame += 1;
        }

        // Decrease click reaction timer
        if (clickReactTimer > 0) {
          clickReactTimer -= 1;
        }

        // Distance to the single portal
        const distToPortal = Math.hypot(pX - x, pY - y);

        // A. GNOME REACHES PORTAL: HOLD PORTAL OPEN & ENTER IT!
        if (distToPortal < 36 && currentPortal && currentPortal.status !== "closing") {
          // If first gnome to arrive: maintain the portal open!
          if (!portalShouldOpen) {
            portalShouldOpen = true;
            bubbleAudio.playPortalWarp();
          }

          // Gnome enters the portal!
          bubbleAudio.playClick();
          newlyEnteredCount += 1;
          useBeeHiveStore.getState().triggerBeeReturn(sprite.id);

          return {
            ...sprite,
            insidePortal: true,
            action: "portal_entering" as SpriteAction,
            clickReactTimer: 0,
          };
        }

        // B. CLIMBING & CHASING PORTAL AI
        // Calculate desire vector toward portal
        const dx = pX - x;
        const dy = pY - y;
        const isPortalAbove = dy < -25; // Portal is higher up (e.g. at upper menu frame)

        // Check if gnome is near a climbable wall / window side edge
        const nearbyWall = climbableWalls.find(
          (w) => Math.abs(w.x - x) < 14 && y >= w.y1 - 10 && y <= w.y2 + 10
        );

        // If near wall and portal is higher: start climbing up!
        if (nearbyWall && isPortalAbove && action !== "climbing") {
          action = "climbing";
          x = nearbyWall.x + (nearbyWall.side === "left" ? 4 : -4);
          vx = 0;
          vy = -1.3; // Steady upward climb
          isGrounded = false;
        }

        // Behavior during CLIMBING
        if (action === "climbing") {
          // Climb upward along the wall towards upper menu frame
          vy = -1.4;
          vx = 0;

          // If reached top of screen or upper menu frame
          if (y <= menuFrameY + 4) {
            // Step onto the upper frame of the window menu!
            action = "menu_perching";
            y = menuFrameY;
            vy = 0;
            vx = dx > 0 ? 0.7 : -0.7;
            isGrounded = true;
          } else if (nearbyWall && y <= nearbyWall.y1 + 4) {
            // Reached top of window ledge: step onto top ledge
            action = "walker";
            y = nearbyWall.y1;
            vy = 0;
            vx = dx > 0 ? 0.8 : -0.8;
            isGrounded = true;
          }
        } else if (action === "menu_perching") {
          // WALKING & PERCHING ALONG UPPER WINDOW MENU FRAME
          y = menuFrameY;
          vy = 0;
          isGrounded = true;

          // Walk towards portal along menu frame
          if (Math.abs(dx) > 10) {
            vx = dx > 0 ? 0.75 : -0.75;
            facing = vx > 0 ? "right" : "left";
          } else {
            vx = 0;
          }

          // If portal moves away from menu bar down into workspace: float gently down
          if (dy > 60 && !isPortalOpen) {
            action = "floater";
            hasLeafGlider = true;
            isGrounded = false;
            vy = 0.6;
          }
        } else {
          // WALKING OR FLOATING
          if (isPortalOpen) {
            // PORTAL IS HELD OPEN: ALL GNOMES RUSH TO GET INTO IT!
            const speed = 1.6;
            const angle = Math.atan2(dy, dx);
            vx = Math.cos(angle) * speed;
            vy = Math.sin(angle) * speed;
            isGrounded = false;
            facing = vx > 0 ? "right" : "left";
            action = "floater";
          } else if (isGrounded) {
            // Walk toward portal or climbable wall
            const walkDir = dx > 0 ? 1 : -1;
            vx = walkDir * 0.65;
            facing = vx > 0 ? "right" : "left";
            action = "walker";

            // If portal is above, occasionally hop towards ledges
            if (isPortalAbove && Math.random() < 0.02) {
              vy = -3.2;
              isGrounded = false;
            }
          } else {
            // Floating in air with leaf glider
            if (hasLeafGlider) {
              vy = Math.min(vy + 0.04, 0.75);
              // Steer gently towards portal
              vx += (dx > 0 ? 0.04 : -0.04);
              vx = Math.max(-1.2, Math.min(1.2, vx));
            } else {
              vy += 0.2;
            }
          }
        }

        // Apply velocities
        x += vx * (dt * 60);
        y += vy * (dt * 60);

        // Screen boundary collisions
        if (x <= minX) {
          x = minX;
          vx = Math.abs(vx) * 0.8;
          facing = "right";
        } else if (x >= maxX) {
          x = maxX;
          vx = -Math.abs(vx) * 0.8;
          facing = "left";
        }

        // Menu frame top bound
        if (y <= menuFrameY) {
          y = menuFrameY;
          if (action === "climbing") {
            action = "menu_perching";
            isGrounded = true;
          }
        }

        // Floor collision
        if (y >= floorY) {
          y = floorY;
          vy = 0;
          isGrounded = true;
          if (action === "floater") action = "walker";
        }

        // Window ledge collisions
        if (action !== "climbing") {
          for (let i = 0; i < windowLedges.length; i++) {
            const ledge = windowLedges[i];
            if (x >= ledge.x1 && x <= ledge.x2) {
              if (y >= ledge.y - 4 && y <= ledge.y + 8 && vy >= 0) {
                y = ledge.y;
                vy = 0;
                isGrounded = true;
                if (action === "floater") action = "walker";
                break;
              }
            }
          }
        }

        return {
          ...sprite,
          x,
          y,
          vx,
          vy,
          facing,
          action,
          frame,
          isGrounded,
          hasLeafGlider,
          clickReactTimer,
          actionTimer: (actionTimer || 200) - 1,
        };
      });

      // 3. SYNCHRONIZE PORTAL HELD OPEN & ALL GNOMES ENTERED
      const currentSprites = nextSprites;
      const activeGnomes = currentSprites.filter((s) => !s.insidePortal);
      const gnomesInside = currentSprites.filter((s) => s.insidePortal).length;
      const totalGnomes = currentSprites.length;

      if (currentPortal) {
        if (portalShouldOpen && !currentPortal.isHeldOpen) {
          currentPortal.isHeldOpen = true;
          currentPortal.status = "held_open";
        }

        currentPortal.gnomesInsideCount = gnomesInside;
        currentPortal.totalGnomesTarget = totalGnomes;

        // If ALL gnomes have entered into the portal:
        if (gnomesInside === totalGnomes && totalGnomes > 0 && !portalTransitRef.current) {
          // Portal closes and disappears!
          currentPortal.status = "closing";
          bubbleAudio.playWindowZoom();

          portalTransitRef.current = true;
          portalRespawnTimerRef.current = 0;

          // After collapse animation, set dormant
          setTimeout(() => {
            if (portalRef.current) {
              portalRef.current.status = "dormant";
              setPortal({ ...portalRef.current, status: "dormant" });
            }
          }, 600);
        }
      }

      spritesRef.current = currentSprites;
      portalRef.current = currentPortal;
      setSprites(currentSprites);
      if (currentPortal) setPortal({ ...currentPortal });

      requestRef.current = requestAnimationFrame(updatePhysics);
    };

    requestRef.current = requestAnimationFrame(updatePhysics);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [enabled, createSinglePortal]);

  if (!enabled) return null;

  return (
    <div
      id="woodland-sprites-container"
      className="absolute inset-0 pointer-events-none z-[9985] overflow-hidden"
    >
      {/* 1. Single Roving Portal Layer */}
      {portal && <PixelGnomePortal portal={portal} />}

      {/* 2. Habitats & Workstations Layer */}
      {habitats.map((habitat) => (
        <div key={habitat.id} className="pointer-events-auto">
          <PixelHabitatWorkstation
            habitat={habitat}
            onInteract={(id, actionKey) => triggerHabitatWork(id, actionKey)}
            onUpgrade={(id) => upgradeHabitat(id)}
            onRemove={(id) => removeHabitat(id)}
          />
        </div>
      ))}

      {/* 3. Woodland Sprite Gnomes Layer */}
      {sprites.map((sprite) => (
        <div key={sprite.id} className="pointer-events-auto">
          <PixelGnomeSprite
            sprite={sprite}
            onClick={() => handleSpriteClick(sprite.id)}
          />
        </div>
      ))}
    </div>
  );
};
