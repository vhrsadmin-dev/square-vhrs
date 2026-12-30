/* ported from legacy-source by tools/port-legacy.mjs — edit the source, then re-run the port */

const ICONS={"siren": "<path d=\"M7 18v-6a5 5 0 1 1 10 0v6\" /> <path d=\"M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z\" /> <path d=\"M21 12h1\" /> <path d=\"M18.5 4.5 18 5\" /> <path d=\"M2 12h1\" /> <path d=\"M12 2v1\" /> <path d=\"m4.929 4.929.707.707\" /> <path d=\"M12 12v6\" />", "chart-pie": "<path d=\"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z\" /> <path d=\"M21.21 15.89A10 10 0 1 1 8 2.83\" />", "layout-dashboard": "<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\" /> <rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\" />", "inbox": "<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\" /> <path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\" />", "copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\" /> <path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\" />", "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" /> <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /> <path d=\"M16 3.13a4 4 0 0 1 0 7.75\" />", "file-text": "<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\" /> <path d=\"M14 2v4a2 2 0 0 0 2 2h4\" /> <path d=\"M10 9H8\" /> <path d=\"M16 13H8\" /> <path d=\"M16 17H8\" />", "folder-kanban": "<path d=\"M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z\" /> <path d=\"M8 10v4\" /> <path d=\"M12 10v2\" /> <path d=\"M16 10v6\" />", "git-branch-plus": "<path d=\"M6 3v12\" /> <path d=\"M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z\" /> <path d=\"M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z\" /> <path d=\"M15 6a9 9 0 0 0-9 9\" /> <path d=\"M18 15v6\" /> <path d=\"M21 18h-6\" />", "shield-check": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /> <path d=\"m9 12 2 2 4-4\" />", "send": "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\" /> <path d=\"m21.854 2.147-10.94 10.939\" />", "triangle-alert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\" /> <path d=\"M12 9v4\" /> <path d=\"M12 17h.01\" />", "clipboard-check": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\" /> <path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\" /> <path d=\"m9 14 2 2 4-4\" />", "chart-column": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /> <path d=\"M18 17V9\" /> <path d=\"M13 17V5\" /> <path d=\"M8 17v-3\" />", "file-check-2": "<path d=\"M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4\" /> <path d=\"M14 2v4a2 2 0 0 0 2 2h4\" /> <path d=\"m3 15 2 2 4-4\" />", "timer": "<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\" /> <line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\" /> <circle cx=\"12\" cy=\"14\" r=\"8\" />", "chart-line": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /> <path d=\"m19 9-5 5-4-4-3 3\" />", "receipt-indian-rupee": "<path d=\"M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z\" /> <path d=\"M8 7h8\" /> <path d=\"M12 17.5 8 15h1a4 4 0 0 0 0-8\" /> <path d=\"M8 11h8\" />", "building-2": "<path d=\"M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z\" /> <path d=\"M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2\" /> <path d=\"M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2\" /> <path d=\"M10 6h4\" /> <path d=\"M10 10h4\" /> <path d=\"M10 14h4\" /> <path d=\"M10 18h4\" />", "list-checks": "<path d=\"m3 17 2 2 4-4\" /> <path d=\"m3 7 2 2 4-4\" /> <path d=\"M13 6h8\" /> <path d=\"M13 12h8\" /> <path d=\"M13 18h8\" />", "truck": "<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\" /> <path d=\"M15 18H9\" /> <path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\" /> <circle cx=\"17\" cy=\"18\" r=\"2\" /> <circle cx=\"7\" cy=\"18\" r=\"2\" />", "user-cog": "<circle cx=\"18\" cy=\"15\" r=\"3\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" /> <path d=\"M10 15H6a4 4 0 0 0-4 4v2\" /> <path d=\"m21.7 16.4-.9-.3\" /> <path d=\"m15.2 13.9-.9-.3\" /> <path d=\"m16.6 18.7.3-.9\" /> <path d=\"m19.1 12.2.3-.9\" /> <path d=\"m19.6 18.7-.4-1\" /> <path d=\"m16.8 12.3-.4-1\" /> <path d=\"m14.3 16.6 1-.4\" /> <path d=\"m20.7 13.8 1-.4\" />", "scroll-text": "<path d=\"M15 12h-5\" /> <path d=\"M15 8h-5\" /> <path d=\"M19 17V5a2 2 0 0 0-2-2H4\" /> <path d=\"M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3\" />", "settings": "<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />", "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\" /> <path d=\"M2 12h20\" />", "smartphone": "<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\" ry=\"2\" /> <path d=\"M12 18h.01\" />", "log-in": "<path d=\"M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4\" /> <polyline points=\"10 17 15 12 10 7\" /> <line x1=\"15\" x2=\"3\" y1=\"12\" y2=\"12\" />", "search": "<circle cx=\"11\" cy=\"11\" r=\"8\" /> <path d=\"m21 21-4.3-4.3\" />", "bell": "<path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9\" /> <path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\" />", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\" /> <path d=\"M12 2v2\" /> <path d=\"M12 20v2\" /> <path d=\"m4.93 4.93 1.41 1.41\" /> <path d=\"m17.66 17.66 1.41 1.41\" /> <path d=\"M2 12h2\" /> <path d=\"M20 12h2\" /> <path d=\"m6.34 17.66-1.41 1.41\" /> <path d=\"m19.07 4.93-1.41 1.41\" />", "moon": "<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\" />", "palette": "<circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\" /> <path d=\"M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z\" />", "menu": "<line x1=\"4\" x2=\"20\" y1=\"12\" y2=\"12\" /> <line x1=\"4\" x2=\"20\" y1=\"6\" y2=\"6\" /> <line x1=\"4\" x2=\"20\" y1=\"18\" y2=\"18\" />", "chevron-down": "<path d=\"m6 9 6 6 6-6\" />", "chevron-right": "<path d=\"m9 18 6-6-6-6\" />", "chevron-left": "<path d=\"m15 18-6-6 6-6\" />", "x": "<path d=\"M18 6 6 18\" /> <path d=\"m6 6 12 12\" />", "plus": "<path d=\"M5 12h14\" /> <path d=\"M12 5v14\" />", "filter": "<polygon points=\"22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3\" />", "download": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /> <polyline points=\"7 10 12 15 17 10\" /> <line x1=\"12\" x2=\"12\" y1=\"15\" y2=\"3\" />", "upload": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /> <polyline points=\"17 8 12 3 7 8\" /> <line x1=\"12\" x2=\"12\" y1=\"3\" y2=\"15\" />", "eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />", "eye-off": "<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\" /> <path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\" /> <path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\" /> <path d=\"m2 2 20 20\" />", "lock": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /> <path d=\"M7 11V7a5 5 0 0 1 10 0v4\" />", "lock-open": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /> <path d=\"M7 11V7a5 5 0 0 1 9.9-1\" />", "mail": "<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\" /> <path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\" />", "message-circle": "<path d=\"M7.9 20A9 9 0 1 0 4 16.1L2 22Z\" />", "phone": "<path d=\"M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z\" />", "phone-call": "<path d=\"M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z\" /> <path d=\"M14.05 2a9 9 0 0 1 8 7.94\" /> <path d=\"M14.05 6A5 5 0 0 1 18 10\" />", "mic": "<path d=\"M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z\" /> <path d=\"M19 10v2a7 7 0 0 1-14 0v-2\" /> <line x1=\"12\" x2=\"12\" y1=\"19\" y2=\"22\" />", "ellipsis": "<circle cx=\"12\" cy=\"12\" r=\"1\" /> <circle cx=\"19\" cy=\"12\" r=\"1\" /> <circle cx=\"5\" cy=\"12\" r=\"1\" />", "ellipsis-vertical": "<circle cx=\"12\" cy=\"12\" r=\"1\" /> <circle cx=\"12\" cy=\"5\" r=\"1\" /> <circle cx=\"12\" cy=\"19\" r=\"1\" />", "check": "<path d=\"M20 6 9 17l-5-5\" />", "circle-check": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"m9 12 2 2 4-4\" />", "circle-x": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"m15 9-6 6\" /> <path d=\"m9 9 6 6\" />", "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <polyline points=\"12 6 12 12 16 14\" />", "circle-pause": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <line x1=\"10\" x2=\"10\" y1=\"15\" y2=\"9\" /> <line x1=\"14\" x2=\"14\" y1=\"15\" y2=\"9\" />", "circle-play": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <polygon points=\"10 8 16 12 10 16 10 8\" />", "refresh-cw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\" /> <path d=\"M21 3v5h-5\" /> <path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\" /> <path d=\"M8 16H3v5\" />", "user": "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\" /> <circle cx=\"12\" cy=\"7\" r=\"4\" />", "user-plus": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" /> <line x1=\"19\" x2=\"19\" y1=\"8\" y2=\"14\" /> <line x1=\"22\" x2=\"16\" y1=\"11\" y2=\"11\" />", "arrow-right": "<path d=\"M5 12h14\" /> <path d=\"m12 5 7 7-7 7\" />", "arrow-up-right": "<path d=\"M7 7h10v10\" /> <path d=\"M7 17 17 7\" />", "arrow-down-right": "<path d=\"m7 7 10 10\" /> <path d=\"M17 7v10H7\" />", "arrow-left": "<path d=\"m12 19-7-7 7-7\" /> <path d=\"M19 12H5\" />", "sparkles": "<path d=\"M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z\" /> <path d=\"M20 3v4\" /> <path d=\"M22 5h-4\" /> <path d=\"M4 17v2\" /> <path d=\"M5 18H3\" />", "zap": "<path d=\"M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z\" />", "flag": "<path d=\"M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z\" /> <line x1=\"4\" x2=\"4\" y1=\"22\" y2=\"15\" />", "star": "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\" />", "map-pin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\" /> <circle cx=\"12\" cy=\"10\" r=\"3\" />", "calendar": "<path d=\"M8 2v4\" /> <path d=\"M16 2v4\" /> <rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" /> <path d=\"M3 10h18\" />", "paperclip": "<path d=\"m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48\" />", "trash-2": "<path d=\"M3 6h18\" /> <path d=\"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6\" /> <path d=\"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2\" /> <line x1=\"10\" x2=\"10\" y1=\"11\" y2=\"17\" /> <line x1=\"14\" x2=\"14\" y1=\"11\" y2=\"17\" />", "pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" /> <path d=\"m15 5 4 4\" />", "external-link": "<path d=\"M15 3h6v6\" /> <path d=\"M10 14 21 3\" /> <path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\" />", "columns-3": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /> <path d=\"M9 3v18\" /> <path d=\"M15 3v18\" />", "sliders-horizontal": "<line x1=\"21\" x2=\"14\" y1=\"4\" y2=\"4\" /> <line x1=\"10\" x2=\"3\" y1=\"4\" y2=\"4\" /> <line x1=\"21\" x2=\"12\" y1=\"12\" y2=\"12\" /> <line x1=\"8\" x2=\"3\" y1=\"12\" y2=\"12\" /> <line x1=\"21\" x2=\"16\" y1=\"20\" y2=\"20\" /> <line x1=\"12\" x2=\"3\" y1=\"20\" y2=\"20\" /> <line x1=\"14\" x2=\"14\" y1=\"2\" y2=\"6\" /> <line x1=\"8\" x2=\"8\" y1=\"10\" y2=\"14\" /> <line x1=\"16\" x2=\"16\" y1=\"18\" y2=\"22\" />", "history": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\" /> <path d=\"M3 3v5h5\" /> <path d=\"M12 7v5l4 2\" />", "link-2": "<path d=\"M9 17H7A5 5 0 0 1 7 7h2\" /> <path d=\"M15 7h2a5 5 0 1 1 0 10h-2\" /> <line x1=\"8\" x2=\"16\" y1=\"12\" y2=\"12\" />", "merge": "<path d=\"m8 6 4-4 4 4\" /> <path d=\"M12 2v10.3a4 4 0 0 1-1.172 2.872L4 22\" /> <path d=\"m20 22-5-5\" />", "split": "<path d=\"M16 3h5v5\" /> <path d=\"M8 3H3v5\" /> <path d=\"M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3\" /> <path d=\"m15 9 6-6\" />", "shuffle": "<path d=\"M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22\" /> <path d=\"m18 2 4 4-4 4\" /> <path d=\"M2 6h1.9c1.5 0 2.9.9 3.6 2.2\" /> <path d=\"M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8\" /> <path d=\"m18 14 4 4-4 4\" />", "file-spreadsheet": "<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\" /> <path d=\"M14 2v4a2 2 0 0 0 2 2h4\" /> <path d=\"M8 13h2\" /> <path d=\"M14 13h2\" /> <path d=\"M8 17h2\" /> <path d=\"M14 17h2\" />", "scan-line": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\" /> <path d=\"M17 3h2a2 2 0 0 1 2 2v2\" /> <path d=\"M21 17v2a2 2 0 0 1-2 2h-2\" /> <path d=\"M7 21H5a2 2 0 0 1-2-2v-2\" /> <path d=\"M7 12h10\" />", "fingerprint": "<path d=\"M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4\" /> <path d=\"M14 13.12c0 2.38 0 6.38-1 8.88\" /> <path d=\"M17.29 21.02c.12-.6.43-2.3.5-3.02\" /> <path d=\"M2 12a10 10 0 0 1 18-6\" /> <path d=\"M2 16h.01\" /> <path d=\"M21.8 16c.2-2 .131-5.354 0-6\" /> <path d=\"M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2\" /> <path d=\"M8.65 22c.21-.66.45-1.32.57-2\" /> <path d=\"M9 6.8a6 6 0 0 1 9 5.2v2\" />", "graduation-cap": "<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\" /> <path d=\"M22 10v6\" /> <path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\" />", "briefcase": "<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\" /> <rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\" />", "house": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\" /> <path d=\"M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" />", "id-card": "<path d=\"M16 10h2\" /> <path d=\"M16 14h2\" /> <path d=\"M6.17 15a3 3 0 0 1 5.66 0\" /> <circle cx=\"9\" cy=\"11\" r=\"2\" /> <rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"2\" />", "scale": "<path d=\"m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z\" /> <path d=\"m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z\" /> <path d=\"M7 21h10\" /> <path d=\"M12 3v18\" /> <path d=\"M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2\" />", "gavel": "<path d=\"m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8\" /> <path d=\"m16 16 6-6\" /> <path d=\"m8 8 6-6\" /> <path d=\"m9 7 8 8\" /> <path d=\"m21 11-8-8\" />", "credit-card": "<rect width=\"20\" height=\"14\" x=\"2\" y=\"5\" rx=\"2\" /> <line x1=\"2\" x2=\"22\" y1=\"10\" y2=\"10\" />", "landmark": "<line x1=\"3\" x2=\"21\" y1=\"22\" y2=\"22\" /> <line x1=\"6\" x2=\"6\" y1=\"18\" y2=\"11\" /> <line x1=\"10\" x2=\"10\" y1=\"18\" y2=\"11\" /> <line x1=\"14\" x2=\"14\" y1=\"18\" y2=\"11\" /> <line x1=\"18\" x2=\"18\" y1=\"18\" y2=\"11\" /> <polygon points=\"12 2 20 7 4 7\" />", "hash": "<line x1=\"4\" x2=\"20\" y1=\"9\" y2=\"9\" /> <line x1=\"4\" x2=\"20\" y1=\"15\" y2=\"15\" /> <line x1=\"10\" x2=\"8\" y1=\"3\" y2=\"21\" /> <line x1=\"16\" x2=\"14\" y1=\"3\" y2=\"21\" />", "bot": "<path d=\"M12 8V4H8\" /> <rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\" /> <path d=\"M2 14h2\" /> <path d=\"M20 14h2\" /> <path d=\"M15 13v2\" /> <path d=\"M9 13v2\" />", "square-check-big": "<path d=\"M21 10.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.5\" /> <path d=\"m9 11 3 3L22 4\" />", "circle-dot": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <circle cx=\"12\" cy=\"12\" r=\"1\" />", "circle": "<circle cx=\"12\" cy=\"12\" r=\"10\" />", "info": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 16v-4\" /> <path d=\"M12 8h.01\" />", "circle-help": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\" /> <path d=\"M12 17h.01\" />", "log-out": "<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\" /> <polyline points=\"16 17 21 12 16 7\" /> <line x1=\"21\" x2=\"9\" y1=\"12\" y2=\"12\" />", "key-round": "<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\" /> <circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />", "database": "<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\" /> <path d=\"M3 5V19A9 3 0 0 0 21 19V5\" /> <path d=\"M3 12A9 3 0 0 0 21 12\" />", "server": "<rect width=\"20\" height=\"8\" x=\"2\" y=\"2\" rx=\"2\" ry=\"2\" /> <rect width=\"20\" height=\"8\" x=\"2\" y=\"14\" rx=\"2\" ry=\"2\" /> <line x1=\"6\" x2=\"6.01\" y1=\"6\" y2=\"6\" /> <line x1=\"6\" x2=\"6.01\" y1=\"18\" y2=\"18\" />", "webhook": "<path d=\"M18 16.98h-5.99c-1.1 0-1.95.94-2.48 1.9A4 4 0 0 1 2 17c.01-.7.2-1.4.57-2\" /> <path d=\"m6 17 3.13-5.78c.53-.97.1-2.18-.5-3.1a4 4 0 1 1 6.89-4.06\" /> <path d=\"m12 6 3.13 5.73C15.66 12.7 16.9 13 18 13a4 4 0 0 1 0 8\" />", "activity": "<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\" />", "target": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <circle cx=\"12\" cy=\"12\" r=\"6\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" />", "award": "<path d=\"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526\" /> <circle cx=\"12\" cy=\"8\" r=\"6\" />", "gauge": "<path d=\"m12 14 4-4\" /> <path d=\"M3.34 19a10 10 0 1 1 17.32 0\" />", "layers": "<path d=\"m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z\" /> <path d=\"m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65\" /> <path d=\"m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65\" />", "package": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\" /> <path d=\"M12 22V12\" /> <path d=\"m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7\" /> <path d=\"m7.5 4.27 9 5.15\" />", "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\" /> <path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\" />", "percent": "<line x1=\"19\" x2=\"5\" y1=\"5\" y2=\"19\" /> <circle cx=\"6.5\" cy=\"6.5\" r=\"2.5\" /> <circle cx=\"17.5\" cy=\"17.5\" r=\"2.5\" />", "printer": "<path d=\"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2\" /> <path d=\"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6\" /> <rect x=\"6\" y=\"14\" width=\"12\" height=\"8\" rx=\"1\" />", "stamp": "<path d=\"M5 22h14\" /> <path d=\"M19.27 13.73A2.5 2.5 0 0 0 17.5 13h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1.5c0-.66-.26-1.3-.73-1.77Z\" /> <path d=\"M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-3-3c-1.66 0-3 1-3 3s1 2 1 3.5V13\" />", "languages": "<path d=\"m5 8 6 6\" /> <path d=\"m4 14 6-6 2-3\" /> <path d=\"M2 5h12\" /> <path d=\"M7 2h1\" /> <path d=\"m22 22-5-10-5 10\" /> <path d=\"M14 18h6\" />", "qr-code": "<rect width=\"5\" height=\"5\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"5\" height=\"5\" x=\"16\" y=\"3\" rx=\"1\" /> <rect width=\"5\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\" /> <path d=\"M21 16h-3a2 2 0 0 0-2 2v3\" /> <path d=\"M21 21v.01\" /> <path d=\"M12 7v3a2 2 0 0 1-2 2H7\" /> <path d=\"M3 12h.01\" /> <path d=\"M12 3h.01\" /> <path d=\"M12 16v.01\" /> <path d=\"M16 12h1\" /> <path d=\"M21 12v.01\" /> <path d=\"M12 21v-1\" />", "camera": "<path d=\"M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z\" /> <circle cx=\"12\" cy=\"13\" r=\"3\" />", "navigation": "<polygon points=\"3 11 22 2 13 21 11 13 3 11\" />", "hourglass": "<path d=\"M5 22h14\" /> <path d=\"M5 2h14\" /> <path d=\"M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22\" /> <path d=\"M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2\" />", "move-right": "<path d=\"M18 8L22 12L18 16\" /> <path d=\"M2 12H22\" />", "kanban": "<path d=\"M6 5v11\" /> <path d=\"M12 5v6\" /> <path d=\"M18 5v14\" />", "list": "<path d=\"M3 12h.01\" /> <path d=\"M3 18h.01\" /> <path d=\"M3 6h.01\" /> <path d=\"M8 12h13\" /> <path d=\"M8 18h13\" /> <path d=\"M8 6h13\" />", "grid-3x3": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /> <path d=\"M3 9h18\" /> <path d=\"M3 15h18\" /> <path d=\"M9 3v18\" /> <path d=\"M15 3v18\" />", "copy-check": "<path d=\"m12 15 2 2 4-4\" /> <rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\" /> <path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\" />", "badge-check": "<path d=\"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z\" /> <path d=\"m9 12 2 2 4-4\" />", "badge-alert": "<path d=\"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z\" /> <line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\" /> <line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\" />", "user-x": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" /> <line x1=\"17\" x2=\"22\" y1=\"8\" y2=\"13\" /> <line x1=\"22\" x2=\"17\" y1=\"8\" y2=\"13\" />", "user-check": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" /> <polyline points=\"16 11 18 13 22 9\" />", "repeat-2": "<path d=\"m2 9 3-3 3 3\" /> <path d=\"M13 18H7a2 2 0 0 1-2-2V6\" /> <path d=\"m22 15-3 3-3-3\" /> <path d=\"M11 6h6a2 2 0 0 1 2 2v10\" />", "shield-alert": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /> <path d=\"M12 8v4\" /> <path d=\"M12 16h.01\" />", "file-warning": "<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\" /> <path d=\"M12 9v4\" /> <path d=\"M12 17h.01\" />", "file-plus-2": "<path d=\"M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4\" /> <path d=\"M14 2v4a2 2 0 0 0 2 2h4\" /> <path d=\"M3 15h6\" /> <path d=\"M6 12v6\" />", "send-horizontal": "<path d=\"M3.714 3.048a.498.498 0 0 0-.683.627l2.843 7.627a2 2 0 0 1 0 1.396l-2.842 7.627a.498.498 0 0 0 .682.627l18-8.5a.5.5 0 0 0 0-.904z\" /> <path d=\"M6 12h16\" />", "at-sign": "<circle cx=\"12\" cy=\"12\" r=\"4\" /> <path d=\"M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8\" />", "building": "<rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\" ry=\"2\" /> <path d=\"M9 22v-4h6v4\" /> <path d=\"M8 6h.01\" /> <path d=\"M16 6h.01\" /> <path d=\"M12 6h.01\" /> <path d=\"M12 10h.01\" /> <path d=\"M12 14h.01\" /> <path d=\"M16 10h.01\" /> <path d=\"M16 14h.01\" /> <path d=\"M8 10h.01\" /> <path d=\"M8 14h.01\" />", "trending-up": "<polyline points=\"22 7 13.5 15.5 8.5 10.5 2 17\" /> <polyline points=\"16 7 22 7 22 13\" />", "trending-down": "<polyline points=\"22 17 13.5 8.5 8.5 13.5 2 7\" /> <polyline points=\"16 17 22 17 22 11\" />"};
Object.assign(ICONS, {
  'panel-left-close': '<rect width="18" height="18" x="3" y="3" rx="2" /> <path d="M9 3v18" /> <path d="m16 15-3-3 3-3" />',
  'panel-left-open': '<rect width="18" height="18" x="3" y="3" rx="2" /> <path d="M9 3v18" /> <path d="m14 9 3 3-3 3" />',
  'chevrons-up-down': '<path d="m7 15 5 5 5-5" /> <path d="m7 9 5-5 5 5" />',
});
/* ================= SAMPLE DATA (UI demo only — no backend) ================= */
let _seed = 20261124;
const rnd = () => { _seed = (_seed * 1664525 + 1013904223) % 4294967296; return _seed / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const TODAY = new Date(2026, 10, 24, 16, 10);
const dAdd = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fmtD = d => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtDs = d => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
const fmtT = d => d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
const ymd = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');

const ROLES = [
  { id: 'superadmin', name: 'Super Admin', person: 'Arun Prakash', scope: 'Global' },
  { id: 'manager', name: 'Manager', person: 'Meena Raghavan', scope: 'All / portfolio' },
  { id: 'teamlead', name: 'Team Lead', person: 'Suresh Kumar', scope: 'Team' },
  { id: 'crt', name: 'CRT', person: 'Priya Srinivasan', scope: 'Own batches' },
  { id: 'dataentry', name: 'Data Entry', person: 'Lakshmi Venkat', scope: 'Assigned' },
  { id: 'qc', name: 'QC Team Lead', person: 'Vignesh Murali', scope: 'QC queue' },
  { id: 'executive', name: 'Executive (Verification)', person: 'Deepak Thangaraj', scope: 'Assigned checks' },
  { id: 'clientadmin', name: 'Client Admin', person: 'Rahul Menon', scope: 'Own org · Zentrix' },
  { id: 'clientuser', name: 'Client User', person: 'Sneha Iyer', scope: 'Own submissions' },
];

const USERS = [
  { id: 'U01', name: 'Arun Prakash', role: 'Super Admin', team: 'Admin', email: 'arun.p@voltechhr.in', status: 'Active', last: '2 min ago', cap: 0, load: 0, mfa: true },
  { id: 'U02', name: 'Meena Raghavan', role: 'Manager', team: 'Operations', email: 'meena.r@voltechhr.in', status: 'Active', last: '12 min ago', cap: 0, load: 0, mfa: true },
  { id: 'U03', name: 'Suresh Kumar', role: 'Team Lead', team: 'Verification A', email: 'suresh.k@voltechhr.in', status: 'Active', last: '5 min ago', cap: 40, load: 18, mfa: true },
  { id: 'U04', name: 'Divya Natarajan', role: 'Team Lead', team: 'Verification B', email: 'divya.n@voltechhr.in', status: 'On Leave', last: '3 days ago', cap: 40, load: 9, mfa: true },
  { id: 'U05', name: 'Priya Srinivasan', role: 'CRT', team: 'CRT', email: 'priya.s@voltechhr.in', status: 'Active', last: 'Now', cap: 60, load: 41, mfa: true },
  { id: 'U06', name: 'Karthik Rajan', role: 'CRT', team: 'CRT', email: 'karthik.r@voltechhr.in', status: 'Active', last: '25 min ago', cap: 60, load: 37, mfa: true },
  { id: 'U07', name: 'Lakshmi Venkat', role: 'Data Entry', team: 'Data Entry', email: 'lakshmi.v@voltechhr.in', status: 'Active', last: 'Now', cap: 35, load: 29, mfa: true },
  { id: 'U08', name: 'Ramesh Babu', role: 'Data Entry', team: 'Data Entry', email: 'ramesh.b@voltechhr.in', status: 'Active', last: '8 min ago', cap: 35, load: 33, mfa: false },
  { id: 'U09', name: 'Nisha Pillai', role: 'Data Entry', team: 'Data Entry', email: 'nisha.p@voltechhr.in', status: 'Active', last: '1 hr ago', cap: 35, load: 21, mfa: true },
  { id: 'U10', name: 'Vignesh Murali', role: 'QC Team Lead', team: 'QC', email: 'vignesh.m@voltechhr.in', status: 'Active', last: '3 min ago', cap: 50, load: 22, mfa: true },
  { id: 'U11', name: 'Anitha Krishnan', role: 'QC', team: 'QC', email: 'anitha.k@voltechhr.in', status: 'Active', last: '18 min ago', cap: 45, load: 31, mfa: true },
  { id: 'U12', name: 'Harish Jayaraman', role: 'QC', team: 'QC', email: 'harish.j@voltechhr.in', status: 'Active', last: '40 min ago', cap: 45, load: 27, mfa: true },
  { id: 'U13', name: 'Deepak Thangaraj', role: 'Executive', team: 'Verification A', email: 'deepak.t@voltechhr.in', status: 'Active', last: 'Now', cap: 30, load: 27, mfa: true, skill: 'Employment' },
  { id: 'U14', name: 'Fathima Nazeer', role: 'Executive', team: 'Verification A', email: 'fathima.n@voltechhr.in', status: 'Active', last: '9 min ago', cap: 30, load: 22, mfa: true, skill: 'Education' },
  { id: 'U15', name: 'Gokul Senthil', role: 'Executive', team: 'Verification B', email: 'gokul.s@voltechhr.in', status: 'Active', last: '14 min ago', cap: 30, load: 30, mfa: true, skill: 'Address / Field' },
  { id: 'U16', name: 'Sneha Raman', role: 'Executive', team: 'Verification B', email: 'sneha.r@voltechhr.in', status: 'Active', last: '2 hr ago', cap: 30, load: 14, mfa: true, skill: 'ID / Court' },
  { id: 'U17', name: 'Bharath Kannan', role: 'Executive', team: 'Verification A', email: 'bharath.k@voltechhr.in', status: 'Inactive 46d', last: '46 days ago', cap: 30, load: 0, mfa: false, skill: 'Employment' },
];
const EXECS = USERS.filter(u => u.role === 'Executive' && u.load > 0);
const DES = USERS.filter(u => u.role === 'Data Entry');
const QCS = USERS.filter(u => u.role === 'QC' || u.role === 'QC Team Lead');

const CLIENTS = [
  { code: 'ZTX', name: 'Zentrix Software Pvt Ltd', industry: 'IT Services', status: 'Active', state: 'Karnataka', gstin: '29AABCZ1234K1Z5', pan: 'AABCZ1234K', tat: 10, terms: 'Net 30', cycle: 'Monthly', dpa: true, msa: '01 Apr 2025 – 31 Mar 2027', retention: '3 years', template: 'Corporate Blue v3', spoc: 'Rahul Menon', email: 'hr.bgv@zentrix.example', domains: ['zentrix.example'], pkg: ['Standard', 'Premium'], active: 64, color: '#1240e0' },
  { code: 'MRB', name: 'Meridian Bank Ltd', industry: 'Banking / BFSI', status: 'Active', state: 'Maharashtra', gstin: '27AACCM5678L1Z2', pan: 'AACCM5678L', tat: 8, terms: 'Net 45', cycle: 'Monthly', dpa: true, msa: '15 Jun 2025 – 14 Jun 2028', retention: '7 years', template: 'BFSI Strict v2', spoc: 'Ananya Kulkarni', email: 'talent.verify@meridianbank.example', domains: ['meridianbank.example'], pkg: ['BFSI'], active: 48, color: '#0b8793' },
  { code: 'KVL', name: 'Kaveri Logistics Pvt Ltd', industry: 'Logistics', status: 'Active', state: 'Tamil Nadu', gstin: '33AADCK9012M1Z8', pan: 'AADCK9012M', tat: 12, terms: 'Net 30', cycle: 'Fortnightly', dpa: true, msa: '01 Jan 2026 – 31 Dec 2026', retention: '3 years', template: 'Standard v4', spoc: 'Senthil Murugan', email: 'hr@kaverilogistics.example', domains: ['kaverilogistics.example'], pkg: ['Standard', 'Blue-collar'], active: 37, color: '#b26a00' },
  { code: 'ORH', name: 'Orbit Health Systems', industry: 'Healthcare', status: 'Active', state: 'Telangana', gstin: '36AAECO3456N1Z1', pan: 'AAECO3456N', tat: 10, terms: 'Net 30', cycle: 'Monthly', dpa: true, msa: '10 Mar 2026 – 09 Mar 2027', retention: '5 years', template: 'Standard v4', spoc: 'Dr. Kavya Reddy', email: 'people.ops@orbithealth.example', domains: ['orbithealth.example'], pkg: ['Premium', 'Healthcare'], active: 29, color: '#d12a3c' },
  { code: 'NGR', name: 'Nilgiri Retail Ventures', industry: 'Retail', status: 'On Hold', state: 'Tamil Nadu', gstin: '33AAFCN7890P1Z4', pan: 'AAFCN7890P', tat: 12, terms: 'Advance', cycle: 'Monthly', dpa: false, msa: 'Renewal pending', retention: '3 years', template: 'Standard v4', spoc: 'Joseph Mathew', email: 'recruit@nilgiriretail.example', domains: ['nilgiriretail.example'], pkg: ['Fresher'], active: 6, color: '#7a5af5' },
  { code: 'CFT', name: 'Coromandel Fintech', industry: 'Fintech', status: 'Active', state: 'Tamil Nadu', gstin: '33AAGCC2345Q1Z6', pan: 'AAGCC2345Q', tat: 8, terms: 'Net 15', cycle: 'Monthly', dpa: true, msa: '01 Aug 2026 – 31 Jul 2028', retention: '7 years', template: 'BFSI Strict v2', spoc: 'Aditi Sharma', email: 'bgv@coromandelfin.example', domains: ['coromandelfin.example'], pkg: ['BFSI', 'Premium'], active: 33, color: '#0f8a4f' },
  { code: 'BPB', name: 'Bluepeak BPO Services', industry: 'BPO / ITES', status: 'Active', state: 'Kerala', gstin: '32AAHCB6789R1Z3', pan: 'AAHCB6789R', tat: 10, terms: 'Net 30', cycle: 'Weekly', dpa: true, msa: '01 Feb 2026 – 31 Jan 2027', retention: '2 years', template: 'Standard v4', spoc: 'Nikhil Varghese', email: 'onboarding@bluepeak.example', domains: ['bluepeak.example'], pkg: ['Fresher', 'Standard'], active: 52, color: '#1d6fd6' },
  { code: 'VLM', name: 'Vellore Motors Ltd', industry: 'Manufacturing', status: 'Prospect', state: 'Tamil Nadu', gstin: '33AAICV0123S1Z9', pan: 'AAICV0123S', tat: 12, terms: 'Net 30', cycle: 'Monthly', dpa: false, msa: 'Draft', retention: '3 years', template: '—', spoc: 'Ganesh Iyer', email: 'hrd@vellore-motors.example', domains: ['vellore-motors.example'], pkg: [], active: 0, color: '#6B6B76' },
];
const clientBy = c => CLIENTS.find(x => x.code === c);

/* verification teams — each check master belongs to one or more teams (Reference, Gap and Resume are shared
   by the Employment and Education teams) */
const CHECK_TEAMS = [
  { id: 'address', name: 'Address Team', ic: 'house', d: 'Address, database, credit, drug, family, integrity and neighbourhood checks' },
  { id: 'employment', name: 'Employment Team', ic: 'briefcase', d: 'Employment, UAN, reference, gap and resume checks' },
  { id: 'education', name: 'Education Team', ic: 'graduation-cap', d: 'Education, reference, gap, resume and antecedent checks' },
  { id: 'checks', name: 'Checks Team', ic: 'shield-check', d: 'Court, police, identity, social media, GST / directorship and tax-document checks' },
];
const CATALOG = [
  /* Address Team */
  { code: 'ADDRP', name: 'Address – physical visit', cat: 'Address', teams: ['address'], tat: '8–10', tatd: 10, price: 700, min: 560, cost: 380, docs: 'Address proof, utility bill', route: 'Field vendor (geo-tagged)' },
  { code: 'ADDRD', name: 'Address – digital self-verification', cat: 'Address', teams: ['address'], tat: '8–10', tatd: 8, price: 250, min: 200, cost: 40, docs: 'Address proof', route: 'Geo-tagged mobile link' },
  { code: 'DB', name: 'Global database check (GDB)', cat: 'Database', teams: ['address'], tat: '3–5', tatd: 3, price: 250, min: 200, cost: 70, docs: '—', route: 'Database API' },
  { code: 'CIBIL', name: 'CIBIL / credit check', cat: 'Financial', teams: ['address'], tat: '3–5', tatd: 4, price: 300, min: 240, cost: 110, docs: 'Explicit credit consent', route: 'Bureau API' },
  { code: 'DRUG', name: 'Drug test (5-panel)', cat: 'Medical', teams: ['address'], tat: '3–5', tatd: 5, price: 1200, min: 960, cost: 750, docs: 'Lab report', route: 'Partner lab' },
  { code: 'FAM', name: 'Family check', cat: 'Family', teams: ['address'], tat: '3–5', tatd: 4, price: 200, min: 160, cost: 30, docs: 'Family details declaration', route: 'Call / field visit' },
  { code: 'INTG', name: 'Integrity check', cat: 'Integrity', teams: ['address'], tat: '3–5', tatd: 5, price: 350, min: 280, cost: 60, docs: '—', route: 'Field enquiry + database' },
  { code: 'NBR', name: 'Neighbourhood check', cat: 'Address', teams: ['address'], tat: '3–5', tatd: 5, price: 300, min: 240, cost: 120, docs: '—', route: 'Field vendor (neighbour enquiry)' },
  /* Employment Team (Reference, Gap and Resume are shared with the Education Team) */
  { code: 'EMP', name: 'Employment verification', cat: 'Employment', teams: ['employment'], tat: '8–10', tatd: 10, price: 650, min: 520, cost: 120, docs: 'Relieving letter, last 3 payslips, offer letter', route: 'HR email / EPFO / call' },
  { code: 'UAN', name: 'UAN verification', cat: 'Employment', teams: ['employment'], tat: '1–3', tatd: 2, price: 100, min: 80, cost: 10, docs: 'UAN number, EPFO consent', route: 'EPFO portal / API' },
  { code: 'REF', name: 'Reference check', cat: 'Reference', teams: ['employment', 'education'], tat: '3–5', tatd: 5, price: 200, min: 160, cost: 20, docs: 'Referee contacts', route: 'Call (recorded)' },
  { code: 'GAP', name: 'Gap check', cat: 'Gap', teams: ['employment', 'education'], tat: '3–5', tatd: 4, price: 150, min: 120, cost: 10, docs: 'Gap declaration + proof', route: 'Document review' },
  { code: 'CV', name: 'Resume check', cat: 'Integrity', teams: ['employment', 'education'], tat: '3–5', tatd: 3, price: 150, min: 120, cost: 8, docs: 'Resume', route: 'Resume parse + review' },
  /* Education Team */
  { code: 'EDU10', name: 'Education – 10th', cat: 'Education', teams: ['education'], tat: '8–10', tatd: 10, price: 450, min: 360, cost: 60, docs: 'Marksheet', route: 'DigiLocker → Board portal' },
  { code: 'EDU12', name: 'Education – 12th', cat: 'Education', teams: ['education'], tat: '8–10', tatd: 10, price: 450, min: 360, cost: 60, docs: 'Marksheet', route: 'DigiLocker → Board portal' },
  { code: 'EDUUG', name: 'Education – UG', cat: 'Education', teams: ['education'], tat: '8–10', tatd: 10, price: 800, min: 640, cost: 520, docs: 'Degree certificate, consolidated marksheet', route: 'DigiLocker/NAD → University' },
  { code: 'EDUPG', name: 'Education – PG', cat: 'Education', teams: ['education'], tat: '8–10', tatd: 10, price: 900, min: 720, cost: 640, docs: 'Degree certificate, marksheets', route: 'DigiLocker/NAD → University' },
  { code: 'ANT', name: 'Antecedent check', cat: 'Reference', teams: ['education'], tat: '3–5', tatd: 5, price: 250, min: 200, cost: 30, docs: 'Referee / institution contacts', route: 'Call (recorded)' },
  /* Checks Team */
  { code: 'COURT', name: 'Criminal court check', cat: 'Criminal', teams: ['checks'], tat: '3–5', tatd: 4, price: 350, min: 280, cost: 90, docs: '—', route: 'Digital court DB + human review' },
  { code: 'CRIM', name: 'Criminal police check', cat: 'Criminal', teams: ['checks'], tat: '3–5', tatd: 5, price: 900, min: 720, cost: 450, docs: 'ID + address proof', route: 'Field / police station' },
  { code: 'PAN', name: 'Identity – PAN', cat: 'Identity', teams: ['checks'], tat: '3–5', tatd: 3, price: 40, min: 30, cost: 3, docs: 'PAN card', route: 'PAN API (name match)' },
  { code: 'AAD', name: 'Identity – Aadhaar (offline / DigiLocker)', cat: 'Identity', teams: ['checks'], tat: '3–5', tatd: 3, price: 30, min: 20, cost: 2, docs: 'Masked Aadhaar / XML', route: 'Offline e-KYC' },
  { code: 'PASS', name: 'Identity – Passport', cat: 'Identity', teams: ['checks'], tat: '3–5', tatd: 5, price: 120, min: 100, cost: 45, docs: 'Passport (front/back)', route: 'Vendor' },
  { code: 'SOC', name: 'Social media check', cat: 'Integrity', teams: ['checks'], tat: '3–5', tatd: 4, price: 300, min: 240, cost: 60, docs: '—', route: 'OSINT tool' },
  { code: 'GSTD', name: 'GST / Directorship check', cat: 'Corporate', teams: ['checks'], tat: '3–5', tatd: 4, price: 300, min: 240, cost: 40, docs: 'GSTIN / DIN (if any)', route: 'GST portal + MCA21 (DIN)' },
  { code: 'ITR', name: 'ITR (income tax return)', cat: 'Financial', teams: ['checks'], tat: '3–5', tatd: 4, price: 200, min: 160, cost: 10, docs: 'ITR-V acknowledgement', route: 'Document + Income Tax portal' },
  { code: 'F16', name: 'Form 16', cat: 'Financial', teams: ['checks'], tat: '3–5', tatd: 4, price: 200, min: 160, cost: 10, docs: 'Form 16 (Part A & B)', route: 'Document + TRACES' },
  { code: 'F26AS', name: 'Form 26AS', cat: 'Financial', teams: ['checks'], tat: '3–5', tatd: 4, price: 200, min: 160, cost: 10, docs: 'Form 26AS statement', route: 'TRACES / Income Tax portal' },
  /* not in any team list yet — assign one in the catalogue */
  { code: 'MLC', name: 'Medical license check', cat: 'Professional', teams: [], tat: '3–5', tatd: 5, price: 400, min: 320, cost: 80, docs: 'Medical council registration certificate', route: 'State / National Medical Council registry' },
];
const catBy = c => CATALOG.find(x => x.code === c);
const PACKAGES = {
  'Standard': ['PAN', 'AAD', 'EMP', 'EMP', 'EDUUG', 'ADDRD', 'COURT', 'CV'],
  'Premium': ['PAN', 'AAD', 'EMP', 'EMP', 'EDUUG', 'EDUPG', 'ADDRP', 'COURT', 'CRIM', 'REF', 'DB', 'GAP'],
  'BFSI': ['PAN', 'AAD', 'EMP', 'EMP', 'EDUUG', 'ADDRP', 'COURT', 'CRIM', 'CIBIL', 'F16', 'DB', 'REF'],
  'Fresher': ['PAN', 'AAD', 'EDU10', 'EDU12', 'EDUUG', 'ADDRD', 'COURT'],
  'Blue-collar': ['AAD', 'ADDRP', 'CRIM', 'REF'],
  'Healthcare': ['PAN', 'AAD', 'EMP', 'EDUUG', 'EDUPG', 'ADDRP', 'COURT', 'DRUG', 'REF'],
};
/* custom check masters + packages saved from the Verification catalogue (sq.catalog.v1) */
(() => { try { const d = JSON.parse(SQ_STORE.getItem('sq.catalog.v1') || 'null'); if (!d) return; (d.checks || []).forEach(k => { if (!CATALOG.some(x => x.code === k.code)) CATALOG.push(k); }); Object.entries(d.edits || {}).forEach(([c, v]) => { const k = CATALOG.find(x => x.code === c); if (k) Object.assign(k, v, { edited: true }); }); Object.entries(d.packages || {}).forEach(([n, c]) => { if (Array.isArray(c) && c.every(x => CATALOG.some(k => k.code === x))) PACKAGES[n] = c; }); } catch (e) { } })();

/* one order for checks everywhere = the Verification Catalogue: Address → Employment → Education → Checks team → no team.
   ckRank: position of a check code · ckSort: codes in that order · ckTplRank: position of a form template (its first linked check) */
const ckArrange = () => { const t = k => { const i = CHECK_TEAMS.findIndex(x => x.id === k.teams[0]); return i < 0 ? CHECK_TEAMS.length : i; }; CATALOG.sort((a, b) => t(a) - t(b)); };
ckArrange();
const ckRank = code => { const i = CATALOG.findIndex(k => k.code === code); return i < 0 ? 9999 : i; };
const ckSort = codes => [...codes].sort((a, b) => ckRank(a) - ckRank(b));
const ckTplRank = t => { if (!t) return 9999; if (t.vt === 'Candidate Information') return -1; const s = t.services || t.svc || [], l = s.length ? s : CATALOG.filter(k => k.cat === t.vt).map(k => k.code); return l.length ? Math.min(...l.map(ckRank)) : 9999; };
const ckTplSort = list => [...list].sort((a, b) => ckTplRank(a) - ckTplRank(b) || String(a.name).localeCompare(b.name));

/* 20 configurable statuses — grouped as per BRD §9 */
const STATUSES = [
  { s: 'Not Started', g: 'Documents', tone: '', clock: 'Running' },
  { s: 'Pending Documents', g: 'Documents', tone: 'warn', clock: 'Running (configurable)' },
  { s: 'Documents Received', g: 'Documents', tone: 'info', clock: 'Running' },
  { s: 'Resubmission Required', g: 'Documents', tone: 'bad', clock: 'Running' },
  { s: 'Batched', g: 'Verification', tone: 'accent', clock: 'Running' },
  { s: 'Under Verification', g: 'Verification', tone: 'info', clock: 'Running' },
  { s: 'In Progress', g: 'Verification', tone: 'info', clock: 'Running' },
  { s: 'Awaiting Employer Response', g: 'Verification', tone: 'teal', clock: 'Running' },
  { s: 'Awaiting Institution Response', g: 'Verification', tone: 'teal', clock: 'Running' },
  { s: 'Clarification Required', g: 'Verification', tone: 'warn', clock: 'Running' },
  { s: 'Insufficient', g: 'Waiting on client', tone: 'pause', clock: 'Paused with reason' },
  { s: 'On Hold', g: 'Waiting on client', tone: 'pause', clock: 'Paused with reason' },
  { s: 'QC Pending', g: 'QC', tone: 'accent', clock: 'Running' },
  { s: 'QC Rejected', g: 'QC', tone: 'bad', clock: 'Running' },
  { s: 'QC Approved', g: 'QC', tone: 'ok', clock: 'Running' },
  { s: 'Verified – Clear', g: 'Terminal', tone: 'ok', clock: 'Stopped' },
  { s: 'Verified – Discrepancy', g: 'Terminal', tone: 'bad', clock: 'Stopped · exception approval' },
  { s: 'Unable to Verify', g: 'Terminal', tone: '', clock: 'Stopped · exception approval' },
  { s: 'Negative', g: 'Terminal', tone: 'bad', clock: 'Stopped · exception approval' },
  { s: 'Closed', g: 'Terminal', tone: '', clock: 'Stopped' },
];

/* ---------- Status Master: flat list per stage (stage → statuses). Every status is independent —
   no parent / sub-status hierarchy. STATUSES above stays the system list used by cases, filters and chips.
   Every system status sits here as a locked "sys" entry (name fixed, cannot be deleted). Custom statuses
   live only here and resolve through stBy() via smStatus(). List + order persist per browser (prototype). */
const SM_KEY = 'sq.statusMaster.v1';
const SM_ROLES = ['TL', 'CRT', 'Ops Manager', 'Super Admin', 'Client', 'Responsible user'];
const SM_TONES = [['', 'Neutral'], ['ok', 'Green — positive'], ['warn', 'Amber — attention'], ['bad', 'Red — adverse'], ['info', 'Teal — informational'], ['teal', 'Blue — in flight'], ['accent', 'Brand'], ['pause', 'Grey — paused']];
const SM_TAT = { Running: ['Running', 'ok'], Paused: ['Paused (wait for client)', 'warn'], Stopped: ['Stopped', ''] };
const smId = () => 'st' + Math.random().toString(36).slice(2, 9);
function smN(s, o = {}) {
  const sys = STATUSES.find(x => x.s === s), clock = sys ? sys.clock : '';
  return {
    id: smId(), s, tone: o.tone ?? (sys ? sys.tone : ''), used: o.used || '',
    tat: o.tat || (clock.startsWith('Paused') ? 'Paused' : clock.startsWith('Stopped') ? 'Stopped' : 'Running'),
    note: o.note ?? (clock.includes('·') ? clock.split('·')[1].trim() : clock.includes('(') ? clock.slice(clock.indexOf('(') + 1, -1) : clock.startsWith('Paused') ? 'with reason' : ''),
    client: o.client || s, alert: o.alert || [], on: o.on !== false, sys: !!sys,
  };
}
function smSeed() {
  const U = { cl: 'New Cases → Candidate List', dc: 'New Cases → Document Collection / Client Data', bt: 'Batches & DE Allocation', de: 'Data Entry', vf: 'Verification (all four teams)', ca: 'Insufficiency · Suggestion · Negative Intimation', qc: 'QC Verification', fr: 'Final Report' };
  const E4 = ['TL', 'CRT', 'Ops Manager', 'Super Admin'];
  const sec = (id, name, ic, used, list) => { list.forEach(n => { n.used = n.used || used; }); return { id, name, ic, list }; };
  return [
    sec('cand', 'Candidate List', 'user', U.cl, [smN('Active', { tone: 'ok' }), smN('In Active'), smN('Duplicate', { tone: 'warn' })]),
    sec('docs', 'Documents', 'file-text', U.dc, [
      smN('Not Started'), smN('Pending Documents', { client: 'Documents Pending' }), smN('Resubmission Required', { client: 'Documents pending' }),
      smN('Documents Insufficiency', { tone: 'bad', client: 'Documents pending', alert: E4 }), smN('Documents Received')]),
    sec('batch', 'Batches', 'layers', U.bt, [
      smN('Batched'), smN('Not Allocated', { tone: 'warn' }), smN('Allocated', { tone: 'ok' }), smN('Pending', { tone: 'warn' }), smN('Completed', { tone: 'ok' })]),
    sec('de', 'Data Entry', 'square-check-big', U.de, [smN('DE Pending', { tone: 'warn' }), smN('DE Completed', { tone: 'ok' }), smN('DE Insufficiency', { tone: 'bad', client: 'In progress', alert: E4 })]),
    sec('verif', 'Verification', 'shield-check', U.vf, [
      smN('In Progress'), smN('Under Verification'), smN('Awaiting Response', { tone: 'teal', client: 'In progress' }),
      smN('Awaiting Employer Response', { client: 'In progress' }), smN('Awaiting Institution Response', { client: 'In progress' }),
      smN('Clarification Required', { client: 'In progress' }), smN('YTI'),
      smN('Positive', { tone: 'ok', tat: 'Stopped' }), smN('Verified – Clear'), smN('Interim (Positive)', { tone: 'info' }),
      smN('Amber', { tone: 'warn', tat: 'Stopped' }), smN('Verified – Discrepancy', { alert: ['Ops Manager'] }), smN('Unable to Verify'),
      smN('Negative', { alert: ['Ops Manager'] }), smN('Interim (Negative)', { tone: 'bad' }),
      smN('On Hold', { client: 'Action required' }), smN('Insufficient', { client: 'Action required', alert: E4 }),
      smN('Suggestion', { tone: 'info', tat: 'Paused', client: 'Action required', alert: ['CRT', 'Client'] }),
      smN('Negative Intimation', { tone: 'bad', tat: 'Paused', client: 'Action required', alert: ['CRT', 'Ops Manager', 'Client'] }),
      smN('Re-opened', { tone: 'bad', client: 'In progress', alert: ['TL'] })]),
    sec('capprove', 'Client approval', 'building-2', U.ca, [smN('Wait for client approval', { tone: 'warn', tat: 'Paused', client: 'Action required', alert: ['Client'] })]),
    sec('qc', 'QC Verification', 'clipboard-check', U.qc, [smN('QC Pending'), smN('QC Rejected', { client: 'In progress', alert: ['Responsible user'] }), smN('QC Approved', { client: 'QC Completed' })]),
    sec('final', 'Final Report Submission', 'file-check-2', U.fr, [
      smN('Report Shared', { tone: 'ok', tat: 'Stopped', alert: ['Client'] }), smN('Closed'),
      smN('Report Not Shared', { tone: 'warn' }), smN('Re-opened report shared', { tone: 'info' }), smN('Re-opened report Pending', { tone: 'bad', client: 'Re-opened', alert: ['Ops Manager'] })]),
  ];
}
/* visit every status: fn(status, list, index, section) — return true to stop */
function smWalk(fn, secs = STATUS_MASTER) {
  for (const sec of secs) for (let i = 0; i < sec.list.length; i++) if (fn(sec.list[i], sec.list, i, sec) === true) return;
}
function smFind(id) { let r = null; smWalk((n, arr, i, sec) => { if (n.id === id) { r = { n, arr, i, sec }; return true; } }); return r; }
function smByName(s) { let r = null; const k = String(s).trim().toLowerCase(); smWalk((n, arr, i, sec) => { if (n.s.toLowerCase() === k) { r = { n, sec }; return true; } }); return r; }
function smStatus(s) { try { const r = smByName(s); return r ? { s: r.n.s, tone: r.n.tone, g: r.sec.name, clock: r.n.tat } : null; } catch (_) { return null; } }
function smTotal() { return STATUS_MASTER.reduce((a, s) => a + s.list.length, 0); }
function smSave() { try { SQ_STORE.setItem(SM_KEY, JSON.stringify({ v: 2, secs: STATUS_MASTER })); } catch (_) { } }
/* older saves held a tree (sec.kids / node.kids): flatten it, depth-first, so every status stands on its own */
function smFlatten(secs) {
  return secs.map(sec => {
    if (Array.isArray(sec.list)) return sec;
    const list = [], go = arr => (arr || []).forEach(n => { const { kids, ...rest } = n; list.push(rest); go(kids); });
    go(sec.kids); const { kids, ...rest } = sec; return { ...rest, list };
  });
}
function smLoad() {
  let secs = null;
  try { const d = JSON.parse(SQ_STORE.getItem(SM_KEY) || 'null'); if (d && Array.isArray(d.secs) && d.secs.length) secs = smFlatten(d.secs); } catch (_) { }
  if (!secs) return smSeed();
  /* a system status added in code later must still appear: append it to its stage */
  const have = new Set(); smWalk(n => { have.add(n.s); }, secs);
  const home = { Documents: 'docs', Verification: 'verif', 'Waiting on client': 'verif', QC: 'qc', Terminal: 'final' };
  STATUSES.filter(x => !have.has(x.s)).forEach(x => { const sec = secs.find(z => z.id === home[x.g]) || secs[secs.length - 1]; sec.list.push(smN(x.s)); });
  return secs;
}
let STATUS_MASTER = smLoad();

const stBy = s => STATUSES.find(x => x.s === s) || smStatus(s) || { s, tone: '', g: '' };

const FIRST = ['Aravind', 'Bhavana', 'Charan', 'Deepika', 'Elango', 'Farhan', 'Gayathri', 'Harini', 'Imran', 'Janani', 'Karthika', 'Lokesh', 'Madhavan', 'Nandhini', 'Om Prakash', 'Pavithra', 'Rajesh', 'Saranya', 'Tarun', 'Uma', 'Vasanth', 'Yamini', 'Ajith', 'Swetha', 'Manoj', 'Revathi', 'Sanjay', 'Keerthana', 'Vikram', 'Divya', 'Abdul', 'Priyanka', 'Naveen', 'Shalini', 'Gautham', 'Anjali', 'Rohit', 'Meghana', 'Surya', 'Ishwarya', 'Kiran', 'Lavanya', 'Prakash', 'Ritu', 'Varun', 'Aishwarya', 'Hari', 'Monisha'];
const LAST = ['Raman', 'Subramanian', 'Krishnan', 'Iyer', 'Nair', 'Reddy', 'Sharma', 'Pillai', 'Menon', 'Gupta', 'Shetty', 'Rao', 'Joseph', 'Khan', 'Chandran', 'Mohan', 'Balaji', 'Rajendran', 'Das', 'Kumar'];
const CITIES = ['Chennai', 'Coimbatore', 'Bengaluru', 'Hyderabad', 'Kochi', 'Madurai', 'Pune', 'Mumbai', 'Trichy', 'Salem'];
const EMPLOYERS = ['Tata Consultancy Services', 'Wipro Ltd', 'HCLTech', 'Cognizant', 'Accenture', 'Zoho Corporation', 'Freshworks', 'Infosys BPM', 'Tech Mahindra', 'L&T Infotech', 'HDFC Bank', 'Axis Bank', 'Ashok Leyland', 'Apollo Hospitals'];
const UNIS = ['Anna University', 'University of Madras', 'Bharathiar University', 'VIT University', 'SRM Institute', 'Osmania University', 'University of Mumbai', 'Amrita Vishwa Vidyapeetham', 'PSG College of Technology', 'Kerala University'];
const AVC = ['#1240e0', '#0b8793', '#d12a3c', '#0f8a4f', '#b26a00', '#7a5af5', '#1d6fd6', '#c2185b', '#6B6B76', '#0e7490'];
const avColor = n => AVC[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % AVC.length];
const initials = n => n.split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();

const CAND_STATUS_W = [
  ['Pending Documents', 7], ['Documents Received', 4], ['Resubmission Required', 2], ['Not Started', 2],
  ['Batched', 3], ['Under Verification', 3], ['In Progress', 6], ['Awaiting Employer Response', 4], ['Awaiting Institution Response', 3], ['Clarification Required', 2],
  ['Insufficient', 4], ['On Hold', 1], ['QC Pending', 4], ['QC Rejected', 2], ['QC Approved', 2],
  ['Verified – Clear', 6], ['Verified – Discrepancy', 2], ['Unable to Verify', 1], ['Negative', 1], ['Closed', 3]];
const wpick = arr => { const tot = arr.reduce((a, x) => a + x[1], 0); let r = rnd() * tot; for (const [v, w] of arr) { if ((r -= w) < 0) return v; } return arr[0][0]; };

const CANDS = [];
const batchesMap = {};
for (let i = 0; i < 64; i++) {
  const first = FIRST[i % FIRST.length], last = pick(LAST);
  const cl = pick(CLIENTS.slice(0, 7));
  const pkg = cl.pkg.length ? pick(cl.pkg) : 'Standard';
  const status = wpick(CAND_STATUS_W);
  const g = stBy(status).g;
  const created = dAdd(TODAY, -rint(1, 16));
  const source = pick(['F1 Email', 'F1 Email', 'F2 Details only', 'F3 Client portal', 'F3 Excel upload', 'F4 Internal']);
  const de = pick(DES);
  const exec = pick(EXECS);
  const codes = PACKAGES[pkg];
  let empN = 0;
  const checks = codes.map((code, k) => {
    const c = catBy(code);
    let st;
    if (g === 'Documents') st = status === 'Not Started' ? 'Not Started' : pick(['Pending Documents', 'Documents Received', 'Pending Documents']);
    else if (status === 'Batched') st = 'Batched';
    else if (g === 'Verification') st = pick(['In Progress', 'Verified – Clear', 'Awaiting Employer Response', 'In Progress', 'Under Verification', code === 'EDUUG' || code === 'EDUPG' ? 'Awaiting Institution Response' : 'Verified – Clear']);
    else if (g === 'Waiting on client') st = k % 3 === 0 ? status : pick(['In Progress', 'Verified – Clear']);
    else if (g === 'QC') st = pick([status, status, 'QC Approved']);
    else st = status === 'Closed' ? 'Verified – Clear' : (k === 2 && status !== 'Verified – Clear' ? status : 'Verified – Clear');
    const label = code === 'EMP' ? `${c.name.replace(' verification', '')} ${++empN}` : c.name;
    const due = dAdd(created, c.tatd + 4);
    const usedPct = Math.min(140, Math.round(((TODAY - created) / 864e5) / (c.tatd * 1.4) * 100) + rint(-10, 15));
    return {
      id: `CHK-${7100 + i * 20 + k}`, code, cat: c.cat, label, status: st, assignee: c.cat === 'Address' ? 'Gokul Senthil' : c.cat === 'Education' ? 'Fathima Nazeer' : c.cat === 'Identity' || c.cat === 'Criminal' ? 'Sneha Raman' : exec.name,
      tat: c.tat, due, pct: Math.max(4, usedPct), attempts: rint(0, 3),
      detail: code === 'EMP' ? pick(EMPLOYERS) : (c.cat === 'Education' ? pick(UNIS) : ''),
    };
  });
  const tatd = Math.max(...checks.map(c => catBy(c.code).tatd));
  const pct = g === 'Terminal' ? rint(55, 98) : Math.min(135, Math.max(6, Math.round(((TODAY - created) / 864e5) / (tatd * 1.4) * 100) + rint(-12, 22)));
  const done = checks.filter(c => stBy(c.status).g === 'Terminal' || c.status === 'QC Approved').length;
  const docPct = g === 'Documents' ? rint(20, 85) : 100;
  const name = `${first} ${last}`;
  const result = status === 'Verified – Clear' || status === 'Closed' ? 'G' : status === 'Verified – Discrepancy' || status === 'Unable to Verify' ? 'A' : status === 'Negative' ? 'R' : 'N';
  let batch = null;
  if (g !== 'Documents') {
    const bd = dAdd(created, rint(1, 3));
    const key = `${cl.code}-${ymd(bd)}`;
    batchesMap[key] = batchesMap[key] || { key, client: cl.code, date: bd, cands: [] };
    batch = key;
  }
  const c = {
    id: `CAN-${(26000 + i * 7 + 113)}`, name, first, client: cl.code, pkg, status, group: g, created, source, de: de.name, exec: exec.name,
    mobile: `+91 9${rint(100000000, 999999999)}`, email: `${first.toLowerCase().replace(' ', '')}.${last.toLowerCase()}@mail.example`,
    dob: fmtD(new Date(rint(1986, 2002), rint(0, 11), rint(1, 28))), city: pick(CITIES), father: `${pick(FIRST)} ${last}`,
    pan: `${'ABCDEFGHJK'[rint(0, 9)]}${'PQRSTUVWX'[rint(0, 8)]}XPK${rint(1000, 9999)}${'ABCDEFGH'[rint(0, 7)]}`, aad: `XXXX XXXX ${rint(1000, 9999)}`,
    checks, pct, docPct, done, total: checks.length, result, batch, priority: rnd() < .12 ? 'Urgent' : 'Normal',
    consent: g === 'Documents' && rnd() < .25 ? 'Pending' : (rnd() < .03 ? 'Withdrawn' : 'Signed v2.1'), day: g === 'Documents' ? rint(1, 3) : 0,
    tatd, due: dAdd(created, tatd + 4), exp: rint(1, 12) + '.' + rint(0, 9) + ' yrs',
  };
  checks.sort((a, b) => ckRank(a.code) - ckRank(b.code));
  CANDS.push(c);
  if (batch) batchesMap[batch].cands.push(c);
}
let bn = 1;
const BATCHES = Object.values(batchesMap).sort((a, b) => b.date - a.date).map((b, i) => {
  const n = b.cands.length;
  const done = b.cands.filter(c => c.group === 'Terminal').length;
  const qc = b.cands.filter(c => c.group === 'QC').length;
  const ver = b.cands.filter(c => c.group === 'Verification').length;
  const ins = b.cands.filter(c => c.group === 'Waiting on client').length;
  const risk = Math.max(...b.cands.map(c => c.group === 'Terminal' ? 0 : c.pct));
  return {
    id: `BGV-${b.client}-${ymd(b.date)}-${String((i % 3) + 1).padStart(3, '0')}`, client: b.client, date: b.date, n, done, qc, ver, ins,
    pkg: [...new Set(b.cands.map(c => c.pkg))].join(', '), pct: Math.round(b.cands.reduce((a, c) => a + c.done / c.total, 0) / n * 100),
    risk, status: done === n ? 'Closed' : risk >= 100 ? 'Breached' : risk >= 70 ? 'At risk' : 'On track', crt: pick(['Priya Srinivasan', 'Karthik Rajan']),
    priority: b.cands.some(c => c.priority === 'Urgent') ? 'Urgent' : 'Normal', expected: dAdd(b.date, 12), createdBy: pick(DES).name, cands: b.cands,
    forwarded: rnd() < .9,
  };
});
CANDS.forEach(c => { if (c.batch) c.batchId = BATCHES.find(b => b.id.startsWith(`BGV-${c.batch.split('-')[0]}-${c.batch.split('-')[1]}`)).id; });

const EMAILS = [
  { id: 'M1', from: 'hr.bgv@zentrix.example', client: 'ZTX', subj: 'BGV initiation – 3 new joiners (Dec batch)', time: '16:02', att: 7, cands: 3, conf: .96, state: 'Staged', snippet: 'Please initiate verification for the attached candidates. Excel tracker and documents attached.' },
  { id: 'M2', from: 'talent.verify@meridianbank.example', client: 'MRB', subj: 'Re: Pending docs – Imran Khan', time: '15:41', att: 2, cands: 1, conf: .93, state: 'Thread linked', snippet: 'Attaching relieving letter and Form-16 for Imran as requested.' },
  { id: 'M3', from: 'ravi.k@gmail.example', client: null, subj: 'Candidate details for verification', time: '15:20', att: 4, cands: 2, conf: .71, state: 'Unmapped', snippet: 'Hi team, sharing details of two candidates for our Hosur plant. Regards, Ravi' },
  { id: 'M4', from: 'onboarding@bluepeak.example', client: 'BPB', subj: 'Fresher batch – 12 candidates', time: '14:55', att: 1, cands: 12, conf: .98, state: 'Staged', snippet: 'PFA the client template with 12 fresher candidates. Documents will follow via link.' },
  { id: 'M5', from: 'bgv@coromandelfin.example', client: 'CFT', subj: 'Urgent: Senior Manager – Risk', time: '13:30', att: 9, cands: 1, conf: .88, state: 'Needs validation', snippet: 'Please treat as urgent. Candidate joins on 2nd Dec. All documents attached.' },
  { id: 'M6', from: 'people.ops@orbithealth.example', client: 'ORH', subj: 'Nurses onboarding – documents', time: '11:12', att: 14, cands: 4, conf: .91, state: 'Created', snippet: 'Find attached documents for four nursing staff joining next week.' },
  { id: 'M7', from: 'hr@kaverilogistics.example', client: 'KVL', subj: 'Drivers – address & police check', time: '10:05', att: 3, cands: 5, conf: .84, state: 'Needs validation', snippet: 'Five drivers for Chennai hub. Need address and police verification only.' },
];

const DUPES = [
  { id: 'D-118', rule: 'R1 Exact identifier', score: 100, action: 'Blocked – link existing', a: { name: 'Saranya Krishnan', client: 'ZTX', pan: 'AQXPK4471D', dob: '14 Mar 1996', mobile: '+91 98401 22714', id: 'CAN-26211' }, b: { name: 'Saranya K', client: 'ZTX', pan: 'AQXPK4471D', dob: '14 Mar 1996', mobile: '+91 98401 22714', id: 'Staging #ST-3391' } },
  { id: 'D-119', rule: 'R2 Contact', score: 80, action: 'Review queue', a: { name: 'Mohammed Farhan', client: 'BPB', pan: 'BRXPK8812C', dob: '02 Jul 1999', mobile: '+91 97890 55102', id: 'CAN-26302' }, b: { name: 'Mohamed Farhan', client: 'BPB', pan: '—', dob: '02 Jul 1999', mobile: '+91 97890 55102', id: 'Staging #ST-3402' } },
  { id: 'D-120', rule: 'R3 Demographic', score: 70, action: 'Review queue', a: { name: 'Pavithra Rajendran', client: 'KVL', pan: '—', dob: '21 Nov 1994', mobile: '+91 94440 11873', id: 'CAN-26155', father: 'Rajendran S' }, b: { name: 'Pavitra Rajendran', client: 'KVL', pan: '—', dob: '21 Nov 1994', mobile: '+91 90031 66420', id: 'Staging #ST-3405', father: 'Rajendran S' } },
  { id: 'D-121', rule: 'R4 Cross-client', score: 'Info', action: 'Allowed – no data shared', a: { name: 'Vikram Shetty', client: 'MRB', pan: 'CTXPK2290A', dob: '09 Jan 1990', mobile: '•••', id: 'CAN-25980' }, b: { name: 'Vikram Shetty', client: 'CFT', pan: 'CTXPK2290A', dob: '09 Jan 1990', mobile: '+91 98840 77311', id: 'Staging #ST-3410' } },
  { id: 'D-122', rule: 'R5 Re-verification', score: 'Info', action: 'Flag & reference prior case', a: { name: 'Lavanya Nair', client: 'ORH', pan: 'DNXPK5521F', dob: '30 Apr 1993', mobile: '+91 99620 41187', id: 'CAN-21877 (closed 214 days ago)' }, b: { name: 'Lavanya Nair', client: 'ORH', pan: 'DNXPK5521F', dob: '30 Apr 1993', mobile: '+91 99620 41187', id: 'Staging #ST-3415' } },
];

const THIRD = [
  { id: 'TP-501', cand: 'Aravind Raman', check: 'Employment 1', party: 'Wipro Ltd – HR Shared Services', type: 'Employer', sent: '12 Nov', attempts: 3, next: '25 Nov', channel: 'Email + Call', status: 'Awaiting response', alt: 'EPFO establishment match' },
  { id: 'TP-502', cand: 'Bhavana Subramanian', check: 'Education – UG', party: 'Anna University – CoE', type: 'Institution', sent: '08 Nov', attempts: 2, next: '26 Nov', channel: 'Courier + Portal', status: 'Fee paid ₹1,200', alt: '—' },
  { id: 'TP-503', cand: 'Charan Iyer', check: 'Employment 2', party: 'Freshworks – People Ops', type: 'Employer', sent: '18 Nov', attempts: 1, next: '24 Nov', channel: 'Email', status: 'Follow-up due today', alt: '—' },
  { id: 'TP-504', cand: 'Deepika Nair', check: 'Education – PG', party: 'University of Madras', type: 'Institution', sent: '30 Oct', attempts: 4, next: 'Overdue', channel: 'Direct request', status: 'Overdue', alt: 'Vendor network requested' },
  { id: 'TP-505', cand: 'Elango Reddy', check: 'Employment 1', party: 'Ashok Leyland – HR', type: 'Employer', sent: '19 Nov', attempts: 1, next: '27 Nov', channel: 'Email', status: 'Acknowledged', alt: '—' },
  { id: 'TP-506', cand: 'Gayathri Menon', check: 'Reference', party: 'Mr. Ramesh (ex-manager)', type: 'Referee', sent: '21 Nov', attempts: 2, next: '25 Nov', channel: 'Call (recorded)', status: 'No answer ×2', alt: 'Second referee' },
  { id: 'TP-507', cand: 'Harini Shetty', check: 'Education – UG', party: 'VIT University', type: 'Institution', sent: '15 Nov', attempts: 1, next: '29 Nov', channel: 'Portal', status: 'In portal queue', alt: '—' },
  { id: 'TP-508', cand: 'Janani Joseph', check: 'Employment 1', party: 'HDFC Bank – HR Ops', type: 'Employer', sent: '05 Nov', attempts: 3, next: '24 Nov', channel: 'Email + Call', status: 'Response received', alt: '—' },
];

const QC_ERRORS = [
  { id: 'QE-901', cat: 'Data entry', sev: 'Major', user: 'Ramesh Babu', cand: 'Tarun Gupta', check: 'Employment 1', field: 'Date of exit', before: '31-03-2024', after: '31-03-2023', reviewer: 'Anitha Krishnan', date: '23 Nov', repeat: 3, dispute: '—' },
  { id: 'QE-902', cat: 'Wrong tag', sev: 'Minor', user: 'Nisha Pillai', cand: 'Uma Rao', check: 'Education – 12th', field: 'Document tag', before: '10th marksheet', after: '12th marksheet', reviewer: 'Harish Jayaraman', date: '23 Nov', repeat: 1, dispute: '—' },
  { id: 'QE-903', cat: 'Wrong result', sev: 'Critical', user: 'Gokul Senthil', cand: 'Vasanth Kumar', check: 'Address – physical', field: 'Result', before: 'Clear', after: 'Discrepancy', reviewer: 'Vignesh Murali', date: '22 Nov', repeat: 1, dispute: 'Upheld' },
  { id: 'QE-904', cat: 'Missing doc not flagged', sev: 'Major', user: 'Ramesh Babu', cand: 'Yamini Das', check: 'Employment 2', field: 'Payslips', before: '1 of 3', after: 'Flag raised', reviewer: 'Anitha Krishnan', date: '21 Nov', repeat: 4, dispute: '—' },
  { id: 'QE-905', cat: 'Report', sev: 'Minor', user: 'Karthik Rajan', cand: 'Ajith Balaji', check: 'Report annexure', field: 'Annexure order', before: 'B,A,C', after: 'A,B,C', reviewer: 'Harish Jayaraman', date: '20 Nov', repeat: 1, dispute: 'Withdrawn' },
  { id: 'QE-906', cat: 'Process', sev: 'Major', user: 'Deepak Thangaraj', cand: 'Swetha Mohan', check: 'Employment 1', field: 'Verifier details', before: 'Missing', after: 'Added', reviewer: 'Anitha Krishnan', date: '19 Nov', repeat: 2, dispute: '—' },
  { id: 'QE-907', cat: 'Communication', sev: 'Minor', user: 'Priya Srinivasan', cand: 'Manoj Chandran', check: 'Insufficiency mail', field: 'Template', before: 'Internal remark shared', after: 'Candidate message', reviewer: 'Vignesh Murali', date: '18 Nov', repeat: 1, dispute: '—' },
  { id: 'QE-908', cat: 'Data entry', sev: 'Minor', user: 'Ramesh Babu', cand: 'Revathi Pillai', check: 'Education – UG', field: 'Year of passing', before: '2017', after: '2018', reviewer: 'Harish Jayaraman', date: '17 Nov', repeat: 5, dispute: '—' },
];

const NOTIFS = [
  { ic: 'siren', tone: 'bad', t: 'L3 escalation — BGV-MRB batch breached 100% TAT', s: '2 candidates · Meridian Bank · Manager + account owner notified', time: '4 min', unread: true, go: 'sla' },
  { ic: 'mail', tone: 'info', t: 'New client email staged — Zentrix (3 candidates)', s: 'AI confidence 0.96 · auto pre-filled', time: '8 min', unread: true, go: 'intake' },
  { ic: 'circle-x', tone: 'bad', t: 'QC rejected Employment 1 — Tarun Gupta', s: 'Data entry · Major · returned to Ramesh Babu', time: '22 min', unread: true, go: 'qc' },
  { ic: 'circle-pause', tone: 'pause', t: 'Insufficient — Keerthana Shetty', s: 'No response after 3 days of DE calls · SLA paused · CRT to inform client', time: '41 min', unread: true, go: 'insufficiency' },
  { ic: 'key-round', tone: 'warn', t: 'Permission change awaiting checker', s: 'Executive role → "documents.sensitive.view" · requested by Meena R', time: '1 hr', unread: false, go: 'users' },
  { ic: 'copy', tone: 'warn', t: 'Duplicate review — R2 contact match (score 80)', s: 'Mohamed Farhan · Bluepeak BPO', time: '2 hr', unread: false, go: 'duplicates' },
  { ic: 'file-check-2', tone: 'ok', t: 'Report v2 delivered — Gayathri Menon', s: 'Portal + password PDF via Zoho Mail', time: '3 hr', unread: false, go: 'reports' },
];

const AUDIT = [
  { t: '24 Nov 16:04', user: 'Lakshmi Venkat', role: 'Data Entry', act: 'document.upload', obj: 'CAN-26120 · Relieving letter', ip: '10.12.4.21', sens: false },
  { t: '24 Nov 15:58', user: 'Deepak Thangaraj', role: 'Executive', act: 'identifier.unmask', obj: 'CAN-26162 · PAN', ip: '10.12.4.33', sens: true, reason: 'Name-match score 0.71 — manual check' },
  { t: '24 Nov 15:51', user: 'Anitha Krishnan', role: 'QC', act: 'qc.reject', obj: 'CHK-7412 · Employment 1', ip: '10.12.4.40', sens: false },
  { t: '24 Nov 15:40', user: 'Meena Raghavan', role: 'Manager', act: 'export.bulk', obj: 'MIS – Client-wise (412 rows)', ip: '10.12.4.11', sens: true, reason: 'Monthly client review' },
  { t: '24 Nov 15:22', user: 'Sneha Raman', role: 'Executive', act: 'document.view.sensitive', obj: 'CAN-26232 · Aadhaar (masked)', ip: '10.12.4.35', sens: true },
  { t: '24 Nov 15:10', user: 'Priya Srinivasan', role: 'CRT', act: 'assignment.reassign', obj: 'BGV-ZTX-20261120-001 → Fathima N', ip: '10.12.4.26', sens: false, reason: 'Divya N on leave' },
  { t: '24 Nov 14:47', user: 'Arun Prakash', role: 'Super Admin', act: 'permission.change.request', obj: 'Role Executive · +documents.sensitive.view', ip: '10.12.4.2', sens: true },
  { t: '24 Nov 14:31', user: 'Rahul Menon', role: 'Client Admin', act: 'report.download', obj: 'RPT-ZTX-0488 v1', ip: '49.207.18.4', sens: false },
  { t: '24 Nov 13:58', user: 'unknown', role: '—', act: 'auth.failed', obj: 'priya.s@voltechhr.in (3 attempts)', ip: '103.21.77.9', sens: true },
  { t: '24 Nov 13:20', user: 'Vignesh Murali', role: 'QC Team Lead', act: 'exception.approve', obj: 'CAN-26099 · Discrepancy', ip: '10.12.4.39', sens: false },
];

const INVOICES = [
  { no: 'INV/26-27/0412', client: 'ZTX', period: 'Oct 2026', cands: 58, checks: 412, base: 248600, pass: 18400, status: 'Paid', due: '15 Nov 2026' },
  { no: 'INV/26-27/0413', client: 'MRB', period: 'Oct 2026', cands: 41, checks: 492, base: 312900, pass: 9600, status: 'Overdue', due: '20 Nov 2026' },
  { no: 'INV/26-27/0414', client: 'BPB', period: 'Wk 46', cands: 26, checks: 168, base: 61200, pass: 2400, status: 'Sent', due: '30 Nov 2026' },
  { no: 'INV/26-27/0415', client: 'CFT', period: 'Oct 2026', cands: 22, checks: 270, base: 171300, pass: 6800, status: 'Paid', due: '10 Nov 2026' },
  { no: 'INV/26-27/0416', client: 'ORH', period: 'Oct 2026', cands: 18, checks: 162, base: 129700, pass: 22100, status: 'Draft', due: '—' },
  { no: 'INV/26-27/0417', client: 'KVL', period: '1–15 Nov', cands: 31, checks: 124, base: 74600, pass: 15200, status: 'Sent', due: '05 Dec 2026' },
];

const VENDORS = [
  { id: 'V-21', name: 'TrueAddress Field Services', type: 'Address / field', region: 'Tamil Nadu, Kerala', open: 23, tat: 4.2, quality: 97, rate: '₹380 / visit', geo: true },
  { id: 'V-22', name: 'Southern Police Verification Co.', type: 'Police verification', region: 'South India', open: 14, tat: 6.1, quality: 94, rate: '₹450 / check', geo: true },
  { id: 'V-23', name: 'EduConfirm Network', type: 'Education (remote)', region: 'Pan-India', open: 9, tat: 7.8, quality: 92, rate: 'By quote', geo: false },
  { id: 'V-24', name: 'MedLab Partners', type: 'Drug / medical', region: 'Chennai, Hyderabad', open: 5, tat: 2.4, quality: 99, rate: '₹750 / panel', geo: false },
  { id: 'V-25', name: 'NorthStar Verifiers', type: 'Address / field', region: 'Maharashtra, Karnataka', open: 11, tat: 5.0, quality: 88, rate: '₹420 / visit', geo: true },
];

const HOLIDAYS = [
  { d: '25 Dec 2026', n: 'Christmas', scope: 'All' }, { d: '01 Jan 2027', n: 'New Year', scope: 'All' }, { d: '14 Jan 2027', n: 'Pongal', scope: 'Tamil Nadu' },
  { d: '15 Jan 2027', n: 'Thiruvalluvar Day', scope: 'Tamil Nadu' }, { d: '26 Jan 2027', n: 'Republic Day', scope: 'All' }, { d: '19 Feb 2027', n: 'Chhatrapati Shivaji Jayanti', scope: 'Maharashtra (MRB)' },
];

const INTEGRATIONS = [
  { n: 'Zoho Mail', d: 'OAuth 2.0 · 4 mailboxes · poll 2 min', ic: 'mail', st: 'Connected', calls: '1,284 msgs / 30d' },
  { n: 'WhatsApp BSP', d: 'Upload links & reminders', ic: 'message-circle', st: 'Connected', calls: '3,912 msgs / 30d' },
  { n: 'TeleCMI / Exotel + voice AI', d: 'DE calls, AI reminder calls, recordings', ic: 'phone-call', st: 'Connected', calls: '2,207 calls / 30d' },
  { n: 'SMS DLT', d: 'OTP & transactional SMS', ic: 'smartphone', st: 'Connected', calls: '5,480 SMS / 30d' },
  { n: 'PAN verification API', d: 'Name-match score', ic: 'id-card', st: 'Connected', calls: '612 calls · ₹1,836' },
  { n: 'Aadhaar offline / DigiLocker', d: 'Offline e-KYC, NAD education', ic: 'fingerprint', st: 'Connected', calls: '588 calls · ₹1,176' },
  { n: 'EPFO establishment', d: 'Employer / DOJ-DOE match', ic: 'landmark', st: 'Degraded', calls: '214 calls · 3.1% errors' },
  { n: 'Court records', d: 'Digital court DB + human review', ic: 'gavel', st: 'Connected', calls: '402 calls · ₹36,180' },
  { n: 'Credit bureau', d: 'CIBIL (explicit consent)', ic: 'credit-card', st: 'Connected', calls: '96 calls · ₹10,560' },
  { n: 'OCR / LLM', d: 'Classification, OCR, resume parsing, AI summary', ic: 'sparkles', st: 'Connected', calls: '8,921 pages · ₹4,410' },
  { n: 'ClamAV', d: 'Attachment malware scan', ic: 'shield-check', st: 'Connected', calls: '0 threats / 30d' },
];

/* Live app (React + MySQL): every business record comes from the database. The sample records above are only for the
   stand-alone HTML preview, so they are cleared here — Square starts empty until people add their own data. */
if (window.SQ_BRIDGE) [USERS, CLIENTS, CANDS, BATCHES, EMAILS, DUPES, THIRD, QC_ERRORS, NOTIFS, AUDIT, INVOICES, VENDORS].forEach(a => a.splice(0));

/* ================= CORE: helpers, shell, router, components ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS['circle']}</svg>`;
const av = (n, c = '') => `<span class="avatar ${c}" style="background:${avColor(n)}" title="${esc(n)}">${esc(initials(n))}</span>`;
const person = (n, sub = '', c = 'sm') => `<div class="person">${av(n, c)}<div><b>${esc(n)}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
const chip = (s, cls = '') => `<span class="chip ${stBy(s).tone} ${cls}">${esc(s)}</span>`;
const tchip = (t, tone = '') => `<span class="chip ${tone}">${esc(t)}</span>`;
const gar = r => `<span class="gar ${r}" title="${{ G: 'Green – clear', A: 'Amber – review', R: 'Red – adverse', N: 'In progress' }[r]}">${r === 'N' ? '–' : r}</span>`;
const slaTone = (p, paused) => paused ? 'pause' : p >= 100 ? 'bad' : p >= 70 ? 'warn' : 'ok';
const sla = (p, paused = false, label = '') => `<div class="sla"><div class="t"><span>${paused ? 'Paused' : label || (p >= 100 ? 'Breached' : p >= 90 ? 'L2 risk' : p >= 70 ? 'L1 risk' : 'On track')}</span><b>${p}%</b></div><div class="bar ${slaTone(p, paused)}"><i style="width:${Math.min(p, 100)}%"></i></div></div>`;
const bar = (p, tone = '') => `<div class="bar ${tone}"><i style="width:${Math.min(100, p)}%"></i></div>`;
/* document score ring — shared by collection board + list */
const docTone = (c, ready) => ready ? 'ok' : c.status === 'Resubmission Required' ? 'bad' : c.docPct >= 70 ? 'ok' : c.docPct >= 50 ? 'info' : 'warn';
const ring = (p, tone = '', c = '') => `<span class="sring ${tone} ${c}" style="--p:${Math.min(100, p)}" role="img" aria-label="Document score ${p}%"><b>${p}</b></span>`;
const SPC = { accent: null, ok: '#F97316', warn: '#C99A06', bad: '#D64545', pause: '#2563EB', teal: '#0B1F4D', info: '#1E40AF' };
function spark(seed, color, up = true) {
  let h = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const r = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
  const n = 18, pts = [...Array(n)].map((_, i) => 0.35 + (up ? i : n - i) / n * 0.4 + Math.sin(i * 0.9 + r() * 2) * 0.12 + (r() - .5) * .14);
  const W = 200, H = 40, xy = pts.map((v, i) => [i / (n - 1) * W, H - Math.max(.05, Math.min(.95, v)) * H]);
  const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const id = 'sg' + Math.abs(h % 99999);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${color};stop-opacity:.32"/><stop offset="1" style="stop-color:${color};stop-opacity:0"/></linearGradient></defs><path d="${d} L${W} ${H} L0 ${H} Z" fill="url(#${id})"/><path d="${d}" fill="none" style="stroke:${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`;
}
/* stat card — header (tinted icon · title · chevron), big number + note, an optional data visual, and a tinted action button.
   o: l (title), v (value), ic, tone (accent|info|teal|ok|warn|bad|pause), s (note), tr / inv (trend %), go | act + data (card action)
   o.viz  — { t: 'legend', items: [[label, n], …] } | { t: 'bar', v, max, label } | { t: 'dots', n, of }   (real numbers only)
   o.cta  — { l, act, data } button label/action; defaults to "View details" when the card has an action */
function kpiViz(o) {
  const z = o.viz;
  if (z && z.t === 'legend') return `<div class="k-leg">${z.items.map(([l, n], i) => `<span><i style="opacity:${Math.max(.28, 1 - i * .32).toFixed(2)}"></i>${esc(l)} <b>${esc(n)}</b></span>`).join('')}</div>`;
  if (z && z.t === 'bar') { const p = z.max ? Math.max(0, Math.min(100, Math.round(z.v / z.max * 100))) : 0; return `<div class="k-bar"><span role="progressbar" aria-valuenow="${z.v}" aria-valuemin="0" aria-valuemax="${z.max}" aria-label="${esc(o.l)}"><i style="width:${p}%"></i></span><em>${esc(z.label ?? `${z.v} of ${z.max}`)}</em></div>`; }
  if (z && z.t === 'dots') { const of = Math.min(12, Math.max(z.of || z.n, z.n)); return `<div class="k-dots" role="img" aria-label="${esc(`${z.n} of ${z.of || z.n}`)}">${Array.from({ length: of }, (_, i) => `<i class="${i < z.n ? 'on' : ''}"></i>`).join('')}</div>`; }
  if (o.tr) return `<div class="k-trend"><span class="trend ${o.tr > 0 === !o.inv ? 'up' : 'down'}">${ic(o.tr > 0 ? 'trending-up' : 'trending-down', 'sm')}${Math.abs(o.tr)}%</span><em>vs last period</em></div>`;
  return '';
}
const kpi = o => {
  const a = o.go ? `data-act="go" data-r="${o.go}"` : o.act ? `data-act="${o.act}" ${o.data || ''}` : '';
  const c = o.cta || (a ? { l: 'View details' } : null);
  const ca = c && (c.act ? `data-act="${c.act}" ${c.data || ''}` : a);
  return `<div class="card kpi tone-${o.tone || 'accent'}" ${a}><div class="k-head"><span class="k-ic" aria-hidden="true">${ic(o.ic)}</span><span class="k-lbl">${o.l}</span>${a ? `<span class="k-chev" aria-hidden="true">${ic('chevron-right', 'sm')}</span>` : ''}</div><div class="k-val">${o.v}</div>${o.s ? `<div class="k-sub">${o.s}</div>` : ''}${kpiViz(o)}${c && ca ? `<button type="button" class="k-cta" ${ca}>${esc(c.l)}${ic('arrow-right', 'sm')}</button>` : ''}</div>`;
};
const card = (title, body, o = {}) => `<div class="card ${o.cls || ''}" ${o.id ? `id="${o.id}"` : ''}>${title ? `<div class="card-h"><div><h3>${title}</h3>${o.sub ? `<p>${o.sub}</p>` : ''}</div>${o.act ? `<div class="row tight">${o.act}</div>` : ''}</div>` : ''}${o.raw ? body : `<div class="card-b">${body}</div>`}${o.foot ? `<div class="card-f">${o.foot}</div>` : ''}</div>`;
const routeIcon = () => { const i = navItem(); return i ? i[2] : S.route === 'customer' ? 'handshake' : S.route === 'candidate' ? 'user' : 'layout-dashboard'; };
/* page header — same plain style as the Candidates page (fx-head): large title + subtitle on the page background */
/* dark header panel: icon tile + section eyebrow come from the nav entry of the current route */
const phNav = () => { const i = navItem(); if (!i) return null; const g = [...NAV, ...NAV_MORE, ...CNAV].find(x => x.items.includes(i)); return { g: g.g.replace(/^Client Portal · .*/, 'Client portal'), ic: i[2], t: CNAV.includes(g) ? '' : i[1], id: i[0] }; };
const phTitle = t => { const n = phNav(); return n && n.t ? esc(n.t) : t; };   // page titles match the menu
const phIntro = () => { const n = phNav(); return `${n ? `<span class="ph-ic" aria-hidden="true">${ic(n.ic)}</span>` : ''}<div class="ph-tx">${n ? `<span class="ph-eb">${esc(n.g)}</span>` : ''}`; };
const head = (t, p, actions = '') => `<div class="fx-head">${phIntro()}<h1>${phTitle(t)}</h1>${(p = NAV_DESC[(phNav() || {}).id] || p) ? `<p>${p}</p>` : ''}</div>${actions ? `<div class="row nowr">${actions}</div>` : ''}</div>`;
const btn = (l, o = {}) => `<button class="btn ${o.c || ''}" ${o.act ? `data-act="${o.act}"` : ''} ${o.data || ''} ${o.dis ? 'disabled' : ''} ${o.busy ? 'aria-busy="true"' : ''} ${o.title ? `title="${o.title}"` : ''}>${o.ic ? ic(o.ic, 'sm') : ''}${l}</button>`;
const empty = (t, s, ico = 'inbox', a = '') => `<div class="empty"><div class="ei">${ic(ico, 'lg')}</div><b>${t}</b><p>${s}</p>${a ? `<div class="u-mt-14px">${a}</div>` : ''}</div>`;
const field = (l, inner, o = {}) => `<div class="field ${o.full ? 'full' : ''}"><label>${l}${o.req ? ' <span class="req">*</span>' : ''}</label>${inner}${o.hint ? `<span class="hint">${o.hint}</span>` : ''}</div>`;
const inp = (o = {}) => `<input class="input" ${o.id ? `id="${o.id}"` : ''} type="${o.t || 'text'}" value="${esc(o.v || '')}" placeholder="${esc(o.ph || '')}" ${o.req ? 'data-required' : ''} ${o.ro ? 'readonly' : ''}>`;
/* ---------- amount input (₹): currency prefix, Indian digit grouping as you type (12,60,000.50), raw number stored ----------
   amtInp() renders it; the value read back is formatted, so store amtRaw(value). Used by Check Forms and the
   form builder's "Amount" field type (forms-editor.js). */
const AMT_CUR = { INR: ['₹', 'en-IN'], USD: ['$', 'en-US'], EUR: ['€', 'en-IE'], GBP: ['£', 'en-GB'], AED: ['AED', 'en-AE'] };
const amtSym = cur => (AMT_CUR[cur] || AMT_CUR.INR)[0];
/* "₹ 12,60,000.50" → "1260000.50" ('' when empty; amounts are never negative) */
const amtRaw = s => { const t = String(s ?? '').replace(/[^\d.]/g, ''); if (!t) return ''; const [i, ...d] = t.split('.'); return (i.replace(/^0+(?=\d)/, '') || (d.length ? '0' : '')) + (d.length ? '.' + d.join('') : ''); };
/* raw → grouped text. live = while typing: keep a trailing "." and only the decimals typed so far */
function amtFmt(raw, dec = 2, cur = 'INR', live = false) {
  raw = amtRaw(raw); if (raw === '') return '';
  const [i, d] = raw.split('.'), int = BigInt(i || '0').toLocaleString((AMT_CUR[cur] || AMT_CUR.INR)[1]);
  if (!+dec) return int;
  if (live) return int + (d != null ? '.' + d.slice(0, +dec) : '');
  return int + '.' + (d || '').padEnd(+dec, '0').slice(0, +dec);
}
/* Indian-system words for INR: 1260000.5 → "Twelve lakh sixty thousand rupees and fifty paise only" */
function amtWords(raw, cur = 'INR') {
  raw = amtRaw(raw); if (raw === '' || cur !== 'INR') return '';
  const O = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const T = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const two = n => n < 20 ? O[n] : T[Math.floor(n / 10)] + (n % 10 ? '-' + O[n % 10] : '');
  const three = n => [n >= 100 ? O[Math.floor(n / 100)] + ' hundred' : '', n % 100 ? two(n % 100) : ''].filter(Boolean).join(' and ');
  const words = n => { if (n === 0n) return 'zero'; const p = []; const cr = n / 10000000n; n %= 10000000n;
    if (cr) p.push(words(cr) + ' crore'); const l = Number(n / 100000n); n %= 100000n; if (l) p.push(two(l) + ' lakh');
    const th = Number(n / 1000n); n %= 1000n; if (th) p.push(two(th) + ' thousand'); if (n) p.push(three(Number(n))); return p.join(' '); };
  const [i, d] = raw.split('.'), ps = d ? Math.round(+('0.' + d) * 100) : 0, w = words(BigInt(i || '0'));
  const s = `${w} rupee${i === '1' ? '' : 's'}${ps ? ` and ${two(ps)} paise` : ''} only`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/* o: id, v (raw), dec, cur, ph, ro, words, attrs (extra attributes for the <input>) */
const amtInp = (o = {}) => { const dec = o.dec ?? 2, cur = o.cur || 'INR', sym = amtSym(cur);
  return `<div class="amt-wrap"><div class="amt" style="--amt-w:${sym.length > 1 ? 52 : 38}px"><span class="amt-cur" aria-hidden="true">${esc(sym)}</span><input class="input" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" ${o.id ? `id="${o.id}"` : ''} data-amt="${dec}" data-cur="${esc(cur)}" ${o.words ? 'data-amtw="1"' : ''} value="${esc(amtFmt(o.v, dec, cur))}" placeholder="${esc(o.ph || amtFmt('0', dec, cur))}" ${o.ro ? 'readonly' : ''} ${o.attrs || ''}></div>${o.words ? `<span class="amt-words" aria-live="polite">${esc(amtWords(o.v, cur))}</span>` : ''}</div>`; };
/* live formatting: regroup on every keystroke, keep the caret next to the same digit; pad decimals on blur */
document.addEventListener('input', e => {
  const t = e.target; if (!t.matches || !t.matches('input[data-amt]')) return;
  const dec = +t.dataset.amt, pos = t.selectionStart ?? t.value.length, sig = s => s.replace(/[^\d.]/g, '').length, before = sig(t.value.slice(0, pos));
  let raw = amtRaw(t.value); if (!dec) raw = raw.split('.')[0];
  const out = amtFmt(raw, dec, t.dataset.cur, true); t.value = out;
  let i = 0, c = 0; while (i < out.length && c < before) { if (/[\d.]/.test(out[i])) c++; i++; }
  try { t.setSelectionRange(i, i); } catch (_) { }
  if (t.dataset.amtw) { const w = t.closest('.amt-wrap')?.querySelector('.amt-words'); if (w) w.textContent = amtWords(raw, t.dataset.cur); }
});
document.addEventListener('focusout', e => { const t = e.target; if (t.matches && t.matches('input[data-amt]') && t.value) t.value = amtFmt(t.value, +t.dataset.amt, t.dataset.cur); });
/* ---------- styled dropdown menus for every <select> (filters, forms, dialogs) ----------
   The native <select> stays the source of truth: the menu only sets .value and fires input + change,
   so every existing handler keeps working. Touch devices keep the native picker. Opt out per element
   with data-native, and multi-selects / list boxes are left alone. */
const SEL = { el: null, pop: null, act: -1, q: '', items: [], typed: '', typedAt: 0 };
/* js/select.js is the app-wide dropdown; this older menu only runs if that file is missing, so a <select> never opens two menus */
const selOk = s => typeof window.slOpen !== 'function' && s && s.tagName === 'SELECT' && !s.multiple && !(s.size > 1) && !s.disabled && !s.hasAttribute('data-native') && !matchMedia('(pointer: coarse)').matches;
function selOpen(s) {
  selClose(true);
  const opts = [...s.options], many = opts.length > 8;
  SEL.el = s; SEL.q = ''; SEL.items = opts;
  const p = document.createElement('div'); p.className = 'sel-pop'; p.setAttribute('role', 'listbox'); p.id = 'selPop';
  if (s.id) p.setAttribute('aria-labelledby', s.id);
  p.innerHTML = `${many ? `<div class="sel-pop-s">${ic('search', 'sm')}<input class="input sm" id="selPopQ" placeholder="Search…" autocomplete="off" aria-label="Search options"></div>` : ''}<div class="sel-pop-l" id="selPopL"></div>`;
  document.body.appendChild(p); SEL.pop = p;
  selList(); s.setAttribute('aria-expanded', 'true'); s.classList.add('sel-open');
  const r = s.getBoundingClientRect(), w = Math.max(r.width, 190);
  p.style.minWidth = w + 'px'; p.style.maxWidth = Math.max(w, 360) + 'px';
  const left = Math.min(Math.max(8, r.left), innerWidth - p.offsetWidth - 8); let top = r.bottom + 6;
  if (top + p.offsetHeight > innerHeight - 8 && r.top - p.offsetHeight - 6 > 8) { top = r.top - p.offsetHeight - 6; p.classList.add('up'); }
  p.style.left = left + 'px'; p.style.top = top + 'px';
  SEL.act = Math.max(0, s.selectedIndex); selPaint(true);
  if (many) setTimeout(() => $('#selPopQ')?.focus(), 10);
}
function selList() {
  const q = SEL.q.trim().toLowerCase(), s = SEL.el; let html = '', lastG = null;
  SEL.vis = [];
  SEL.items.forEach((o, i) => {
    if (q && !o.text.toLowerCase().includes(q)) return;
    const g = o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : null;
    if (g !== lastG && g) html += `<div class="sel-g">${esc(g)}</div>`; lastG = g;
    SEL.vis.push(i);
    html += `<button type="button" class="sel-opt ${i === s.selectedIndex ? 'on' : ''}" role="option" aria-selected="${i === s.selectedIndex}" data-i="${i}" ${o.disabled ? 'disabled' : ''} tabindex="-1"><span>${esc(o.text)}</span>${i === s.selectedIndex ? ic('check', 'sm') : ''}</button>`;
  });
  $('#selPopL').innerHTML = html || `<div class="sel-e">No matches</div>`;
}
function selPaint(scroll) {
  $$('#selPopL .sel-opt').forEach(b => b.classList.toggle('act', +b.dataset.i === SEL.act));
  const a = $(`#selPopL .sel-opt[data-i="${SEL.act}"]`); if (a && scroll) a.scrollIntoView({ block: 'nearest' });
}
function selPick(i) {
  const s = SEL.el; if (!s) return; const o = s.options[i]; if (!o || o.disabled) return;
  const changed = s.selectedIndex !== i; s.selectedIndex = i; selClose();
  if (changed) { s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); }
}
function selClose(silent) {
  if (!SEL.pop) return; const s = SEL.el;
  SEL.pop.remove(); SEL.pop = null; SEL.el = null;
  if (s) { s.removeAttribute('aria-expanded'); s.classList.remove('sel-open'); if (!silent && document.body.contains(s)) s.focus({ preventScroll: true }); }
}
function selMove(d) {
  const v = SEL.vis.filter(i => !SEL.el.options[i].disabled); if (!v.length) return;
  const k = v.indexOf(SEL.act); SEL.act = v[k < 0 ? 0 : Math.max(0, Math.min(v.length - 1, k + d))]; selPaint(true);
}
document.addEventListener('mousedown', e => {
  if (SEL.pop && e.target.closest('#selPop')) { e.preventDefault(); return; }          // keep focus while choosing
  const s = e.target.closest && e.target.closest('select');
  if (SEL.pop && s === SEL.el) { e.preventDefault(); selClose(); return; }               // second click closes
  if (SEL.pop) selClose(true);
  if (e.button === 0 && selOk(s)) { e.preventDefault(); s.focus({ preventScroll: true }); selOpen(s); }
}, true);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#selPop .sel-opt'); if (b) { e.stopPropagation(); selPick(+b.dataset.i); } }, true);
document.addEventListener('mousemove', e => { const b = e.target.closest && e.target.closest('#selPop .sel-opt'); if (b && +b.dataset.i !== SEL.act) { SEL.act = +b.dataset.i; selPaint(false); } });
document.addEventListener('input', e => { if (e.target.id === 'selPopQ' && SEL.pop) { SEL.q = e.target.value; selList(); SEL.act = SEL.vis.find(i => !SEL.el.options[i].disabled) ?? -1; selPaint(true); } });
document.addEventListener('keydown', e => {
  const s = e.target.closest && e.target.closest('select');
  if (!SEL.pop) {
    if (selOk(s) && (e.key === 'Enter' || e.key === ' ' || e.key === 'F4' || (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')))) { e.preventDefault(); selOpen(s); }
    return;
  }
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); selClose(); }
  else if (e.key === 'Tab') selClose(true);
  else if (e.key === 'ArrowDown') { e.preventDefault(); selMove(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); selMove(-1); }
  else if (e.key === 'Home' || e.key === 'End') { if (e.target.id === 'selPopQ') return; e.preventDefault(); SEL.act = e.key === 'Home' ? SEL.vis[0] : SEL.vis[SEL.vis.length - 1]; selPaint(true); }
  else if (e.key === 'Enter' || (e.key === ' ' && e.target.id !== 'selPopQ')) { e.preventDefault(); if (SEL.act >= 0) selPick(SEL.act); }
  else if (e.key.length === 1 && e.target.id !== 'selPopQ' && !e.ctrlKey && !e.metaKey) {      // type-ahead
    const now = Date.now(); SEL.typed = (now - SEL.typedAt < 700 ? SEL.typed : '') + e.key.toLowerCase(); SEL.typedAt = now;
    const hit = SEL.vis.find(i => SEL.el.options[i].text.toLowerCase().startsWith(SEL.typed) && !SEL.el.options[i].disabled);
    if (hit != null) { SEL.act = hit; selPaint(true); }
  }
}, true);
document.addEventListener('scroll', e => { if (SEL.pop && !(e.target.closest && e.target.closest('#selPop'))) selClose(true); }, true);
window.addEventListener('resize', () => selClose(true));
window.addEventListener('sq:route', () => selClose(true));
const sel = (opts, o = {}) => `<select class="select ${o.c || ''}" ${o.id ? `id="${o.id}"` : ''} ${o.req ? 'data-required' : ''} ${o.attr || ''}>${o.ph ? `<option value="">${o.ph}</option>` : ''}${opts.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${o.v === v ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
const ta = (o = {}) => `<textarea class="textarea" ${o.id ? `id="${o.id}"` : ''} placeholder="${esc(o.ph || '')}" ${o.req ? 'data-required' : ''}>${esc(o.v || '')}</textarea>`;
const sw = (l, on = false, id = '') => `<label class="switch"><input type="checkbox" ${on ? 'checked' : ''} ${id ? `id="${id}"` : ''}><i></i><span>${l}</span></label>`;
const seg = (opts, on, name) => `<div class="seg" data-seg="${name}">${opts.map(o => `<button class="${o === on ? 'on' : ''}" data-act="seg" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
/* a page shared by several menu items shows only the tabs that belong to the open one */
const tabs = (items, on, name, cls = '') => { const at = Object.values(NAV_AT).find(a => a[1] === name && a[2].includes(on)); if (at) items = items.filter(x => at[2].includes(x[0])); return items.length < 2 && at ? '' : tabsHTML(items, on, name, cls); };
const tabsHTML = (items, on, name, cls) => `<div class="tabs ${cls}" data-tabs="${name}">${items.map(([k, l, n]) => `<button class="${k === on ? 'on' : ''}" data-act="tab" data-tab="${k}">${l}${n != null ? `<span class="cnt">${n}</span>` : ''}</button>`).join('')}</div>`;
const S = { role: (window.SQ_BRIDGE && SQ_BRIDGE.user && SQ_BRIDGE.user.role) || 'superadmin', route: 'dashboard', cand: null, tab: {} };

/* ---------- preferences / theme ---------- */
const PREF_DEF = { mode: 'light', density: 'comfortable', font: 'md', side: 'expanded', motion: 'on', night: 'off', width: 'wide', nav: 'sidebar' };
let PREF = { ...PREF_DEF };
try { PREF = { ...PREF_DEF, ...JSON.parse(SQ_STORE.getItem('square-ui') || '{}') }; } catch (e) { }
const isNight = () => { const h = new Date().getHours(); return h >= 19 || h < 7; };
function resolvedMode() {
  const m = PREF.mode === 'midnight' ? 'dark' : PREF.mode === 'slate' ? 'light' : PREF.mode;
  if (PREF.night === 'auto' && isNight()) return 'dark';
  if (m !== 'system') return m;
  const vt = document.documentElement.dataset.theme;
  if (vt === 'dark' || vt === 'light') return vt;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function applyTheme() {
  const h = document.documentElement;
  h.dataset.mode = resolvedMode(); h.dataset.density = PREF.density; h.dataset.fontsize = PREF.font; h.dataset.side = PREF.side; h.dataset.motion = PREF.motion; h.dataset.width = PREF.width; h.dataset.nav = PREF.nav === 'bottom' || PREF.nav === 'rail' ? 'bottom' : 'sidebar'; if (PREF.nav === 'rail') h.dataset.rail = ''; else delete h.dataset.rail;
  try { SQ_STORE.setItem('square-ui', JSON.stringify(PREF)); } catch (e) { }
}
/* light ⇄ dark: the new theme spreads out evenly in a circle from where it was switched (View Transitions; instant if unsupported or motion is reduced) */
let MODE_AT = null;
document.addEventListener('pointerdown', e => { MODE_AT = [e.clientX, e.clientY]; }, true);
function modeSwap(run) {
  const reduce = PREF.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduce || document.hidden) { run(); return; }
  const b = $('.ibtn[data-act=modeToggle]'), r = b && b.getBoundingClientRect();
  const [x, y] = MODE_AT || (r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2]);
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const h = document.documentElement; h.classList.add('mode-swap');
  const t = document.startViewTransition(run);
  t.ready.then(() => h.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => { });
  t.finished.finally(() => h.classList.remove('mode-swap'));
}
function setPref(k, v) {
  const before = document.documentElement.dataset.mode; PREF[k] = v;
  if (resolvedMode() !== before) modeSwap(() => setPrefNow(k, v)); else setPrefNow(k, v);
}
function setPrefNow(k, v) { PREF[k] = v; applyTheme(); refreshCharts(); if (k === 'nav') { bnPopHide(); requestAnimationFrame(bnavSync); } const cb = $('[data-act=collapse]'); if (cb) cb.innerHTML = ic(PREF.side === 'collapsed' ? 'panel-left-open' : 'panel-left-close'); if ($('#themeDrawer')) $('#themeDrawer .m-b').innerHTML = themeBody(); else if (S.route === 'settings') rerender(); }

/* ---------- charts ---------- */
const CH = {}; let AFTER = [];
const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const PAL = () => [cssv('--sq-blue-800'), cssv('--sq-blue-600'), cssv('--sq-amber-600'), cssv('--sq-navy'), cssv('--sq-red-500'), cssv('--sq-orange-500'), cssv('--sq-orange-200'), '#9DA9BD'];
function chart(id, fn) { AFTER.push(() => { const el = document.getElementById(id); if (!el || !window.Chart) return; if (CH[id]) CH[id].destroy(); CH[id] = new Chart(el, fn()); CH[id]._fn = fn; }); }
function refreshCharts() { Object.entries(CH).forEach(([id, c]) => { const el = document.getElementById(id); if (!el) { c.destroy(); delete CH[id]; return; } const fn = c._fn; c.destroy(); CH[id] = new Chart(el, fn()); CH[id]._fn = fn; }); }
function chartDefaults() {
  if (!window.Chart) return;
  Chart.defaults.font.family = 'Inter, system-ui, sans-serif'; Chart.defaults.font.size = 11.5; Chart.defaults.color = cssv('--ink-3');
  Chart.defaults.plugins.legend.labels.boxWidth = 10; Chart.defaults.plugins.legend.labels.boxHeight = 10; Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.maintainAspectRatio = false; Object.assign(Chart.defaults.plugins.tooltip, { backgroundColor: '#040307', titleColor: '#fff', bodyColor: '#E9E3DC', padding: 10, cornerRadius: 8, boxPadding: 5, borderColor: 'rgba(255,255,255,.08)', borderWidth: 1, titleFont: { weight: '700' }, usePointStyle: true }); Chart.defaults.elements.bar.borderRadius = 4; Chart.defaults.elements.line.borderWidth = 2; Chart.defaults.elements.point.hoverRadius = 5; Chart.defaults.animation.duration = PREF.motion === 'off' ? 0 : 600;
}
const axes = (o = {}) => {
  const g = cssv('--border'), t = cssv('--ink-3');
  return { x: { grid: { display: false }, ticks: { color: t }, border: { color: g }, stacked: o.stacked }, y: { grid: { color: g }, ticks: { color: t }, border: { display: false }, beginAtZero: true, stacked: o.stacked, ...(o.y || {}) } };
};
const gfill = (color, a = .35) => c => { const ch = c.chart, ar = ch.chartArea; if (!ar) return color; const g = ch.ctx.createLinearGradient(0, ar.top, 0, ar.bottom); const hex = v => v.startsWith('#') ? v : cssv('--sq-blue-800'); g.addColorStop(0, hex(color) + Math.round(a * 255).toString(16).padStart(2, '0')); g.addColorStop(1, hex(color) + '00'); return g; };
const gbar = (c1, c2) => c => { const ch = c.chart, ar = ch.chartArea; if (!ar) return c1; const g = ch.ctx.createLinearGradient(0, ar.bottom, 0, ar.top); g.addColorStop(0, c2); g.addColorStop(1, c1); return g; };
const legend = (pos = 'bottom') => ({ position: pos, labels: { color: cssv('--ink-2') } });

/* ---------- navigation ---------- */
const INT = ['superadmin', 'manager', 'teamlead', 'crt', 'dataentry', 'qc', 'executive'];
/* main menu: [page, label, icon, roles, badge, sub-heading] */
const R_MGR = ['superadmin', 'manager'], R_TL = [...R_MGR, 'teamlead'], R_VER = [...R_TL, 'executive'], R_MAIL = [...R_TL, 'dataentry'];
const NAV = [
  { g: 'Dashboard', items: [['dashboard', 'Dashboard', 'layout-dashboard', INT]] },
  { g: 'Mailbox', items: [['inbox', 'Inbox', 'inbox', R_MAIL, 7], ['sent', 'Sent', 'send', R_MAIL], ['duplicates', 'Duplicate Cases', 'copy', R_MAIL]] },
  { g: 'Case Management', items: [['candidates', 'Candidate List', 'users', INT], ['collection', 'Document Collection', 'folder-kanban', [...R_MAIL, 'crt'], 18], ['clientdata', 'Client Data', 'database', [...R_MAIL, 'crt']]] },
  { g: 'Operations', items: [['batches', 'Batches & DE Allocation', 'layers', INT], ['checkforms', 'Data Entry', 'square-check-big', [...R_MAIL, 'executive']],
    ['vf-address', 'Address Team', 'house', R_VER, 0, 'Verification'], ['vf-employment', 'Employment Team', 'briefcase', R_VER, 0, 'Verification'], ['vf-education', 'Education Team', 'graduation-cap', R_VER, 0, 'Verification'], ['vf-checks', 'Checks Team', 'list-checks', R_VER, 0, 'Verification'],
    ['insufficiency', 'Insufficiency', 'circle-pause', [...R_TL, 'crt'], 5], ['suggestion', 'Suggestion & Negative Intimation', 'triangle-alert', [...R_TL, 'crt']], ['addcost', 'Additional Cost', 'indian-rupee', [...R_TL, 'crt']]] },
  { g: 'Quality & Reports', items: [['qc-allocation', 'QC Allocation', 'user-check', [...R_TL, 'qc']], ['qc-verification', 'QC Verification', 'clipboard-check', [...R_TL, 'qc'], 8], ['reports', 'Final Report Submission', 'file-check-2', [...R_TL, 'qc'], 4]] },
  { g: 'Master Setup', items: [['users', 'User Management', 'user-cog', R_MGR], ['catalogue', 'Check Master', 'list-checks', [...R_MGR, 'qc']], ['vendors', 'Vendor Master', 'truck', R_VER], ['status-master', 'Status Master', 'tag', R_MGR], ['forms', 'Form Templates', 'layout-template', R_MGR], ['tat', 'TAT Master', 'timer', R_MGR], ['email-templates', 'Email Templates', 'mail', R_MGR], ['notification-rules', 'Notification Rules', 'bell', R_MGR]] },
];
/* pages that are not in the menu: found in the account menu → More pages, and in search */
const NAV_MORE = [{ g: 'More pages', items: [['allocation', 'Allocation & Workload', 'git-branch-plus', [...R_TL, 'crt']], ['thirdparty', 'Third-party Tracker', 'send', [...R_VER, 'crt']], ['qcanalytics', 'QC Analytics', 'chart-column', [...R_TL, 'qc']], ['sla', 'SLA & Escalations', 'siren', [...R_TL, 'crt']], ['mis', 'MIS Reports', 'chart-line', INT], ['billing', 'Billing & Costs', 'receipt-indian-rupee', R_MGR], ['clients', 'Client Contracts', 'building-2', R_MGR], ['audit', 'Audit & Compliance', 'scroll-text', INT], ['settings', 'Settings', 'settings', R_MGR], ['candidatelink', 'Candidate Link', 'smartphone', [...R_MGR, 'dataentry']], ['portal', 'Client Portal (preview)', 'globe', R_MGR]] }];
/* menu items that open part of a shared page: item → [page, tab group, its tabs (first = default)] */
const NAV_AT = {
  inbox: ['intake', 'intake', ['f1', 'f2', 'f3', 'f4', 'unmapped', 'exceptions', 'activity']], sent: ['intake', 'intake', ['sent']], duplicates: ['intake', 'intake', ['dupes']],
  ...Object.fromEntries(CHECK_TEAMS.map(t => ['vf-' + t.id, ['verification', 'vteam', [t.id]]])),
  'qc-allocation': ['qc', 'qc', ['assign']], 'qc-verification': ['qc', 'qc', ['review', 'returned', 'exceptions']],
  users: ['users', 'users', ['users', 'roles', 'matrix']],
  'status-master': ['settings', 'set', ['statuses']], 'email-templates': ['settings', 'set', ['emailtpl']], settings: ['settings', 'set', ['dupes', 'integrations', 'notify', 'security', 'appearance']],
};
const NAV_DESC = {
  sent: 'Emails sent to clients and candidates.', duplicates: 'New cases that may already exist. Compare them and decide.',
  'qc-allocation': 'Assign a reviewer to each completed case. The preparer can’t review their own work.', 'qc-verification': 'Review completed cases, then approve them or return them for correction.',
  users: 'Users, roles and permissions, and clients — all in one place.',
  'status-master': 'Every status used in the app, grouped by stage.', 'email-templates': 'Templates for emails to clients and candidates.', settings: 'Duplicate rules, integrations, notifications and security.',
};
const CNAV = [
  { g: 'Client Portal · Zentrix', items: [['portal', 'Dashboard', 'layout-dashboard'], ['portal-add', 'Add Candidates', 'user-plus'], ['portal-track', 'Track Candidates', 'list-checks', null, 64], ['portal-insuff', 'Insufficiency', 'circle-pause', null, 2], ['portal-reports', 'Reports', 'file-check-2'], ['portal-invoices', 'Invoices', 'receipt-indian-rupee', ['clientadmin']], ['portal-users', 'Users', 'user-cog', ['clientadmin']]] },
];
/* pages without their own menu entry (detail pages, previews) light up the menu item they belong to,
   in the sidebar, the bottom bar and its pop-up. Modules can register more: NAV_PARENT.myDetail = 'myList'. */
const NAV_PARENT = { candidate: 'candidates', customer: 'users', clients: 'users', allocation: 'batches', thirdparty: 'verification', qcanalytics: 'qc-verification' };
const navAll = () => [...navFor(), ...moreFor()].flatMap(g => g.items);
const navKey = (r = S.route) => {
  const ids = navAll().map(i => i[0]), part = ids.filter(id => NAV_AT[id] && NAV_AT[id][0] === r);
  if (part.length) return part.find(id => NAV_AT[id][2].includes(S.tab[NAV_AT[id][1]])) || part[0];
  if (!isClient() && NAV_PARENT[r]) return navKey(NAV_PARENT[r]);
  return ids.includes(r) ? r : r.startsWith('portal') ? 'portal' : r;
};
/* the menu entry of the open page (none for detail pages such as a case file) */
const navItem = () => { const id = NAV_PARENT[S.route] ? S.route : navKey(); return (isClient() ? CNAV : [...NAV, ...NAV_MORE, ...CNAV]).flatMap(g => g.items).find(i => i[0] === id) || null; };
/* the “New” button: only what this person may create */
const quickItems = () => [...(pageCan(['batches', '', '', ['superadmin', 'manager', 'teamlead', 'crt', 'dataentry']]) ? [{ l: 'Create batch', ic: 'layers', act: 'createBatch' }] : []), ...(typeof rbacAct !== 'function' || rbacAct('clients.manage') ? [{ l: 'New client', ic: 'building-2', act: 'newClient' }] : [])];
const isClient = () => S.role === 'clientadmin' || S.role === 'clientuser';
/* may the person open this menu page? v2-rbac.js replaces it with roles + per-user permissions */
let pageCan = i => !i[3] || i[3].includes(S.role);
const navRole = L => L.map(g => ({ g: g.g, items: g.items.filter(i => pageCan(i)) })).filter(g => g.items.length);
/* pages without a menu entry that can still be opened from inside other pages: page → () => may open */
const HIDDEN_OK = {};
const navFor = () => navRole(isClient() ? CNAV : NAV), moreFor = () => isClient() ? [] : navRole(NAV_MORE);
const allowed = r => (r === 'candidate' && !isClient()) || r === 'login' || (HIDDEN_OK[r] && HIDDEN_OK[r]()) || (typeof cstRouteOk === 'function' && cstRouteOk(r)) || navAll().some(i => i[0] === r || (NAV_AT[i[0]] || [])[0] === r) || (!isClient() && r === 'portal' && ['superadmin', 'manager'].includes(S.role)) || (!isClient() && r.startsWith('portal') && ['superadmin', 'manager'].includes(S.role)) || (!isClient() && r === 'mailview');   // mailview: an email opened in its own tab
const TITLES = Object.fromEntries([...NAV, ...NAV_MORE, ...CNAV].flatMap(g => g.items.map(i => [i[0], [i[1], g.g]])));
TITLES.dashboard = ['Dashboard', '']; TITLES.candidate = ['Candidate case file', 'Case Management']; TITLES.login = ['Sign in', ''];

function shell() {
  const r = ROLES.find(x => x.id === S.role);
  return `<div class="app">
  <aside class="sidebar" id="sidebar" aria-label="Main navigation">
    <div class="brand"><span class="sq-logo" role="img" aria-label="Square by VHRS"></span>${isClient() ? '<div class="bt"><small>Client portal</small></div>' : ''}</div>
    <nav class="nav" id="nav">${navHTML()}</nav>
    <div class="side-foot"><button class="role-pick" data-act="roleMenu" title="Switch role (demo)">${av(r.person, 'sm')}<div class="who"><b>${r.person}</b><span>${r.name} · ${r.scope}</span></div>${ic('chevrons-up-down', 'sm')}</button></div>
  </aside>
  <div class="nav-scrim" data-act="closeAll"></div>
  <div class="wrap">
    <div class="lz-bar" id="lzBar" aria-hidden="true"></div>
    <header class="topbar">
      <button class="ibtn mobile-only" data-act="navOpen" aria-label="Open menu">${ic('menu')}</button>
      <span class="top-brand"><span class="sq-logo" role="img" aria-label="Square by VHRS"></span></span>
      <button class="ibtn desk-only" data-act="collapse" title="Collapse or expand the sidebar" aria-label="Toggle sidebar">${ic(PREF.side === 'collapsed' ? 'panel-left-open' : 'panel-left-close')}</button>
      ${backBtn()}
      <div class="crumbs" id="crumbs"></div>
      <button class="gsearch" data-act="cmdk" aria-label="Search">${ic('search', 'sm')}<span>Search… type /c for candidates</span><kbd>/</kbd></button>
      ${isClient() || !quickItems().length ? '' : `<button class="btn primary sm desk-only" data-act="quickAdd">${ic('plus', 'sm')}New</button>`}
      <span class="top-sep desk-only"></span>
      <button class="ibtn" data-act="modeToggle" title="Light / dark" aria-label="Toggle light or dark mode">${ic(resolvedMode() === 'light' ? 'moon' : 'sun')}</button>
      <button class="ibtn" data-act="notifs" title="Notifications" aria-label="Notifications">${ic('bell')}${ntBell()}</button>
      <button class="ibtn" data-act="userMenu" title="Account" aria-label="Account">${av(r.person, 'sm')}</button>
    </header>
    <main class="main" id="main"></main>
  </div>
  <nav class="bnav" id="bnav" aria-label="Main navigation">${bnavHTML()}</nav></div>
  ${isClient() ? chatWidget() : ''}`;
}
/* ---------- bottom navigation (Apple-style, optional) ---------- */
const BNAV_SHORT = { 'Dashboard': 'Home', 'Mailbox': 'Mailbox', 'Case Management': 'Cases', 'Operations': 'Operations', 'Quality & Reports': 'Quality', 'Master Setup': 'Masters' };
const BNAV_TINY = { Home: 'Home', Mailbox: 'Mail', Cases: 'Cases', Masters: 'Setup', Inbox: 'Inbox', Operations: 'Ops', Quality: 'QC', Insights: 'Insights', Admin: 'Admin', Portals: 'Portals', Add: 'Add', Track: 'Track', Pending: 'Pending', Reports: 'Reports', Invoices: 'Bills', Users: 'Users', More: 'More', Dashboard: 'Home' };
const bnLabel = l => `<span class="bn-l">${esc(l)}</span><span class="bn-s" aria-hidden="true">${esc(BNAV_TINY[l] || l.split(' ')[0])}</span>`;
const bnSum = items => { const hot = items.some(i => i[4] === '!'); const n = items.reduce((t, i) => t + (typeof i[4] === 'number' ? i[4] : 0), 0); return hot ? '!' : n || ''; };
// one bar item per top-level module, straight from the same role-filtered NAV as the sidebar
function bnavModel() {
  const groups = navFor();
  if (groups.length === 1) { // client portal: a single module → its pages become the bar, overflow goes into "More"
    const it = groups[0].items, top = it.slice(0, it.length > 6 ? 5 : 6), rest = it.slice(top.length);
    const PS = { portal: 'Home', 'portal-add': 'Add', 'portal-track': 'Track', 'portal-insuff': 'Pending', 'portal-reports': 'Reports', 'portal-invoices': 'Invoices', 'portal-users': 'Users' };
    return top.map(i => ({ link: i, label: PS[i[0]] || i[1] })).concat(rest.length ? [{ g: { g: 'More', items: rest }, label: 'More', icon: 'menu' }] : []);
  }
  return groups.map(g => g.items.length === 1 ? { link: g.items[0], label: BNAV_SHORT[g.g] || g.items[0][1] } : { g, label: BNAV_SHORT[g.g] || g.g, icon: NAV_ICON[g.g] || 'building-2' });
}
const bnBadge = n => n ? `<em class="${n === '!' ? 'hot' : ''}" aria-hidden="true">${n === '!' ? '' : n > 99 ? '99+' : n}</em>` : '';
function bnavHTML() {
  return '<span class="bn-ind" aria-hidden="true"></span>' + bnavModel().map(x => x.link
    ? `<a href="/${x.link[0]}" class="bn-it" data-r="${x.link[0]}" aria-label="${esc(x.link[1])}" data-tip="${esc(x.label)}"><span class="bn-ic">${ic(x.link[2])}${bnBadge(x.link[4])}</span>${bnLabel(x.label)}</a>`
    : `<button type="button" class="bn-it bn-grp" data-act="bnavGrp" data-g="${esc(x.g.g)}" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(x.g.g)}"><span class="bn-ic">${ic(x.icon)}${bnBadge(bnSum(x.g.items))}</span>${bnLabel(x.label)}</button>`).join('');
}
function bnavSync() {
  const r = navKey(), model = bnavModel();
  let act = null;
  $$('#bnav .bn-it').forEach(el => {
    const x = el.dataset.r ? model.find(m => m.link && m.link[0] === el.dataset.r) : model.find(m => m.g && m.g.g === el.dataset.g);
    const on = !!x && (x.link ? x.link[0] === r : x.g.items.some(i => i[0] === r));
    el.classList.toggle('on', on); if (on) { el.setAttribute('aria-current', 'page'); act = el; } else el.removeAttribute('aria-current');
  });
  bnIndicate(act);
}
// sliding highlight that glides to the active item
function bnIndicate(el) {
  const bar = $('#bnav'); if (!bar) return;
  if (!el || !el.offsetWidth) { bar.classList.remove('has-ind'); return; }
  // centre the pill on the active icon
  const ic0 = el.querySelector('.bn-ic') || el, br = bar.getBoundingClientRect(), ir = ic0.getBoundingClientRect();
  bar.style.setProperty('--ind-cx', `${Math.round(ir.left - br.left - bar.clientLeft + ir.width / 2)}px`);
  bar.style.setProperty('--ind-cy', `${Math.round(ir.top - br.top - bar.clientTop + ir.height / 2)}px`);
  // first placement (page load, layout switch, resize) snaps into place; later moves glide
  const first = !bar.classList.contains('has-ind');
  if (first) bar.classList.add('ind-instant');
  requestAnimationFrame(() => { bar.classList.add('has-ind'); if (first) requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.remove('ind-instant'))); });
}
/* ---------- bottom-bar pop-up: hover (or tap) a module to see its pages ---------- */
const BNP = { g: null, t: 0 };
const bnHover = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
function bnPopEl() {
  let p = $('#bnPop'); if (p) return p;
  p = document.createElement('div'); p.id = 'bnPop'; p.className = 'bn-pop'; p.setAttribute('role', 'menu');
  p.addEventListener('mouseenter', () => clearTimeout(BNP.t));
  p.addEventListener('mouseleave', () => { if (bnHover()) bnPopHideSoon(); });
  p.addEventListener('keydown', e => {
    const links = [...p.querySelectorAll('a')], k = links.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); (links[k + 1] || links[0]).focus(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); (links[k - 1] || links[links.length - 1]).focus(); }
    else if (e.key === 'Escape') { e.stopPropagation(); const b = $$('#bnav .bn-grp').find(x => x.dataset.g === BNP.g); bnPopHide(); if (b) b.focus(); }
  });
  p.addEventListener('focusout', e => { if (!p.contains(e.relatedTarget) && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.bn-grp'))) bnPopHideSoon(); });
  document.body.appendChild(p); return p;
}
function bnPopShow(btn, focusFirst) {
  clearTimeout(BNP.t);
  const name = btn.dataset.g, x = bnavModel().find(m => m.g && m.g.g === name); if (!x) return;
  const p = bnPopEl(), r = navKey();
  const switching = !!BNP.g && BNP.g !== name && p.classList.contains('in');
  if (BNP.g !== name) {
    // first open: play the entrance; moving between modules: glide sideways and cross-fade (no re-entrance)
    if (switching) p.classList.add('glide'); else { p.classList.remove('in', 'glide'); void p.offsetWidth; }
    p.setAttribute('aria-label', name);
    p.innerHTML = `<div class="bp-h"><span class="bp-ic">${ic(x.icon, 'sm')}</span><b>${esc(name)}</b><span class="bp-n">${x.g.items.length} pages</span></div>
     <div class="bp-l">${x.g.items.map(i => `<a href="/${i[0]}" role="menuitem" data-r="${i[0]}" class="${i[0] === r ? 'on' : ''}" ${i[0] === r ? 'aria-current="page"' : ''}><span class="bp-i">${ic(i[2], 'sm')}</span><span class="bp-t">${esc(i[1])}</span>${i[4] ? `<em class="${i[4] === '!' ? 'hot' : ''}">${i[4] === '!' ? '' : i[4]}</em>` : ''}</a>`).join('')}</div>`;
  }
  const list = p.querySelector('.bp-l');
  if (switching) list.classList.add('swap');
  list.classList.toggle('scroll', list.scrollHeight > list.clientHeight + 1);
  const b = btn.getBoundingClientRect(), bar = $('#bnav').getBoundingClientRect();
  const side = 'rail' in document.documentElement.dataset && innerWidth > 700;
  p.classList.toggle('side', side);
  if (side) { // floating rail: open to the right of the rail, arrow aimed at the module
    const h = p.offsetHeight || 260, cy = b.top + b.height / 2;
    const top = Math.max(8, Math.min(cy - 34, innerHeight - h - 8));
    p.style.setProperty('--pop-x', `${Math.round(bar.right + 16)}px`);
    p.style.setProperty('--pop-t', `${Math.round(top)}px`);
    p.style.setProperty('--pop-arrow', `${Math.round(cy - top)}px`);
  } else {
    const w = p.offsetWidth || 300, cx = b.left + b.width / 2;
    const left = Math.max(8, Math.min(cx - w / 2, innerWidth - w - 8));
    p.style.setProperty('--pop-x', `${Math.round(left)}px`);
    p.style.setProperty('--pop-b', `${Math.round(innerHeight - bar.top + 10)}px`);
    p.style.setProperty('--pop-arrow', `${Math.round(cx - left)}px`);
  }
  requestAnimationFrame(() => p.classList.add('in'));
  BNP.g = name;
  $$('#bnav .bn-grp').forEach(el => { const on = el === btn; el.classList.toggle('open', on); el.setAttribute('aria-expanded', String(on)); });
  if (focusFirst) setTimeout(() => { const a = p.querySelector('a.on') || p.querySelector('a'); if (a) a.focus(); }, 30);
}
function bnPopHide() {
  clearTimeout(BNP.t); const p = $('#bnPop'); if (p) p.classList.remove('in', 'glide');
  BNP.g = null; $$('#bnav .bn-grp').forEach(el => { el.classList.remove('open'); el.setAttribute('aria-expanded', 'false'); });
}
function bnPopHideSoon() { clearTimeout(BNP.t); BNP.t = setTimeout(bnPopHide, 220); }
function bindBnav() {
  const bar = $('#bnav'); if (!bar || bar._b) return; bar._b = true;
  bar.addEventListener('mouseover', e => {
    if (!bnHover()) return;
    const g = e.target.closest('.bn-grp');
    if (!g) { if (e.target.closest('.bn-it')) bnPopHideSoon(); return; }
    clearTimeout(BNP.t); if (BNP.g === g.dataset.g) return;
    BNP.t = setTimeout(() => bnPopShow(g), BNP.g ? 40 : 110);
  });
  bar.addEventListener('mouseleave', () => { if (bnHover()) bnPopHideSoon(); });
  let rz = 0; addEventListener('resize', () => { bnPopHide(); clearTimeout(rz); rz = setTimeout(() => { const b = $('#bnav'); if (b) b.classList.remove('has-ind'); bnIndicate($('#bnav .bn-it.on')); }, 120); });
}
const NAV_ICON = { 'Mailbox': 'mail', 'Case Management': 'folder-kanban', 'Operations': 'briefcase', 'Quality & Reports': 'shield-check', 'Master Setup': 'settings' };
S.navOpen = (() => { try { return JSON.parse(SQ_STORE.getItem('sq.navopen')) || {}; } catch (_) { return {}; } })();
const navLink = i => `<a href="/${i[0]}" data-r="${i[0]}" title="${esc(i[1])}" ${i[5] ? 'class="sub"' : ''}>${ic(i[2])}<span class="lbl">${i[1]}</span>${i[4] ? `<span class="cnt ${i[4] === '!' ? 'hot' : ''}">${i[4]}</span>` : ''}</a>`;
function navHTML() {
  return navFor().map(g => {
    if (g.items.length === 1) return `<div class="nav-solo">${navLink(g.items[0])}</div>`;
    const on = g.items.some(i => i[0] === navKey());
    const open = on || !!S.navOpen[g.g];
    const n = g.items.reduce((a, i) => a + (typeof i[4] === 'number' ? i[4] : 0), 0), hot = g.items.some(i => i[4] === '!');
    return `<div class="nav-group ${open ? 'open' : ''} ${on ? 'has-on' : ''}">
      <button type="button" class="nav-gh" data-act="navGroup" data-g="${esc(g.g)}" aria-expanded="${open}">${ic(NAV_ICON[g.g] || 'building-2')}<span class="lbl">${g.g}</span>${hot ? '<span class="gcnt hot" aria-label="Needs attention"></span>' : n ? `<span class="gcnt">${n}</span>` : ''}${ic('chevron-down', 'sm nav-chev')}</button>
      <div class="nav-items"><div class="nav-in">${g.items.map((i, n) => `${i[5] && i[5] !== (g.items[n - 1] || [])[5] ? `<div class="nav-sub">${ic('shield-check')}<span>${i[5]}</span></div>` : ''}${navLink(i)}`).join('')}</div></div></div>`;
  }).join('');
}
const navSync = () => $$('#nav .nav-group').forEach(grp => {
  const on = !!grp.querySelector('a.on'); grp.classList.toggle('has-on', on);
  grp.classList.toggle('open', on || !!S.navOpen[grp.querySelector('.nav-gh').dataset.g]);   // the open module, plus any the user opened
  const b = grp.querySelector('.nav-gh'); if (b) b.setAttribute('aria-expanded', grp.classList.contains('open'));
});
/* ---------- smart Back: follows the real in-app navigation history ----------
   Every in-app history entry is stamped with its position (sqi). sqi > 0 means an
   earlier entry of this app exists, so Back = the browser's own back step (works with
   browser Back/Forward). Opened from a bookmark/link/new tab (sqi 0) → Dashboard. */
const NAVH = { i: 0, seen: false };
const homeRoute = () => isClient() ? 'portal' : 'dashboard';
const backBtn = () => `<button type="button" class="tb-back" id="backBtn" data-act="goBack" hidden>${ic('arrow-left', 'sm')}<span>Back</span></button>`;
function navTrack() {
  const st = history.state;
  if (st && typeof st.sqi === 'number') { NAVH.i = st.sqi; if (S.route === 'candidate' && st.cand) S.cand = st.cand; }
  else { NAVH.i = NAVH.seen ? NAVH.i + 1 : 0; try { history.replaceState({ ...(st || {}), sqi: NAVH.i, cand: S.cand }, '', location.href); } catch (e) { } }
  NAVH.seen = true;
}
function backSync() {
  const b = $('#backBtn'); if (!b) return;
  const can = NAVH.i > 0, home = homeRoute();
  b.hidden = !can && S.route === home;
  const tip = can ? 'Go back to previous page' : 'Go to Dashboard';
  b.title = tip; b.setAttribute('aria-label', tip);
}
const UM_ALIAS = { roles: 'access', customers: 'clients' };
/* old page → [page, tab group, tab]: pages that became a tab of another page. Modules add entries. */
const RT_ALIAS = {};   // Roles & Permissions and Client Master now live inside User Management
function render() {
  const iv = /^invite\/(.+)$/.exec(pathRoute()); if (iv) { ivRoute(iv[1]); return; }   // candidate portal (/invite/<code>)
  const asked = pathRoute();
  let r = asked || (isClient() ? 'portal' : 'dashboard');
  if (UM_ALIAS[r]) { S.tab.um = UM_ALIAS[r]; if (r === 'roles' && !['roles', 'matrix'].includes(S.tab.users)) S.tab.users = 'roles'; r = 'users'; setAddress('/users'); }   // old menu links → User Management sections
  if (RT_ALIAS[r]) { const [to, tg, tv] = RT_ALIAS[r]; S.tab[tg] = tv; r = to; setAddress('/' + to); }   // a page that is now a tab of another page (/batch-allocation → /batches)
  const at = NAV_AT[r];   // menu item that opens part of a shared page
  if (at && navAll().some(i => i[0] === r)) { if (!at[2].includes(S.tab[at[1]])) S.tab[at[1]] = at[2][0]; r = at[0]; }
  if (!VIEWS[r]) r = isClient() ? 'portal' : 'dashboard';
  if (!allowed(r)) { r = isClient() ? 'portal' : 'dashboard'; if (pathRoute() !== asked) setAddress('/' + r); }   // an old link to a tab this person can't open
  if (r !== asked && !NAV_AT[asked] && pathRoute() === asked) setAddress('/' + r + location.search);   // "/", an unknown page or one this role can't open: show the page that opened
  S.route = r;
  navTrack();
  Object.keys(CH).forEach(k => { CH[k].destroy(); delete CH[k]; }); AFTER = [];
  document.documentElement.classList.remove('nav-open');
  if (r === 'login') { if (window.SQ_BRIDGE) { SQ_BRIDGE.signOut(); return; } document.getElementById('root').innerHTML = VIEWS.login(); afterRender(); return; }
  if (!$('#main')) { document.getElementById('root').innerHTML = shell(); bindBnav(); }
  bnPopHide();
  backSync(); navMark();
  window.scrollTo(0, 0);
  lazyShow(r);
}
/* ---------- lazy loader: skeleton while a page prepares, then animated entrance + reveal on scroll ---------- */
const LZ = { t: 0, n: 0 };
const motionOn = () => PREF.motion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const skeleton = () => `<div class="sk" aria-hidden="true"><div class="sk-h"><span class="sq-skeleton sk-t"></span><span class="sq-skeleton sk-s"></span></div><div class="sk-g">${'<span class="sq-skeleton sk-c"></span>'.repeat(4)}</div><div class="sk-b"><span class="sq-skeleton sk-p"></span><span class="sq-skeleton sk-p"></span></div><div class="sk-r">${'<span class="sq-skeleton sk-l"></span>'.repeat(5)}</div></div>`;
function lazyShow(r) {
  const main = $('#main'), bar = $('#lzBar'), id = ++LZ.n;
  clearTimeout(LZ.t);
  const paint = () => {
    if (id !== LZ.n) return;
    main.innerHTML = VIEWS[r](); main.removeAttribute('aria-busy');
    main.classList.remove('enter'); void main.offsetWidth; if (motionOn()) main.classList.add('enter');
    afterRender(); revealInit(main);
    if (bar) { bar.classList.add('done'); setTimeout(() => bar.classList.remove('run', 'done'), 450); }
  };
  if (bar) { bar.classList.remove('done'); void bar.offsetWidth; bar.classList.add('run'); }
  if (!motionOn()) { paint(); return; }
  main.setAttribute('aria-busy', 'true'); main.classList.remove('enter'); main.innerHTML = skeleton();
  LZ.t = setTimeout(paint, 240);
}
const REVEAL = '.card,.fx-card,.fx-panel,.kpi,.tblcard,.cx-prof,.cx-hero,.cx-listcard,.mb-shell,.cl-shell,.dk,.fx-kpis>*,.grid>*';
let RV_IO = null;
function revealInit(root) {
  if (!motionOn() || !('IntersectionObserver' in window)) return;
  if (RV_IO) RV_IO.disconnect();
  let batch = 0, bt = 0;
  RV_IO = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target; RV_IO.unobserve(el);
      el.style.setProperty('--rv-d', `${Math.min(batch++, 8) * 45}ms`); clearTimeout(bt); bt = setTimeout(() => { batch = 0; }, 120);
      el.classList.add('rv-in');
      const done = () => { el.classList.remove('rv', 'rv-in'); el.style.removeProperty('--rv-d'); el.removeEventListener('transitionend', done); };
      el.addEventListener('transitionend', done); setTimeout(done, 900);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: .06 });
  const els = [...root.querySelectorAll(REVEAL)];
  els.filter(el => !els.some(o => o !== el && o.contains(el))).forEach(el => { el.classList.add('rv'); RV_IO.observe(el); });
}
function afterRender() { chartDefaults(); const q = AFTER; AFTER = []; q.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
/* ---------- page addresses: real paths (/dashboard, /users, /settings …), kept by React Router ----------
   pathRoute()       the page in the address bar: "/users" → "users", "/invite/AB12" → "invite/AB12"
   go(r)             open a page (adds a history entry; Back returns to the page before)
   setAddress(path)  correct the address without opening anything (no history entry)
   Every page change fires the window event "sq:route" (it used to be "hashchange"). */
const pathRoute = () => { try { return decodeURIComponent(location.pathname).replace(/^\/+|\/+$/g, ''); } catch (e) { return location.pathname.replace(/^\/+|\/+$/g, ''); } };
const routePath = r => '/' + String(r || '').replace(/^[#/]+/, '');
const rtKey = () => location.pathname + location.search;
let RT_KEY = rtKey();
const navTo = (path, replace) => { const nav = window.SQ_BRIDGE && SQ_BRIDGE.navigate; if (nav) nav(path, { replace: !!replace }); else try { history[replace ? 'replaceState' : 'pushState'](history.state, '', path); } catch (e) { /* page opened from a file: no addresses */ } };
const setAddress = path => { if (path !== rtKey()) navTo(path, true); RT_KEY = rtKey(); };
function routeChanged() { if (rtKey() === RT_KEY) return; RT_KEY = rtKey(); window.dispatchEvent(new Event('sq:route')); }
window.sqRouteChanged = routeChanged;            // React Router calls this when the address changes (links, Back, Forward)
const go = r => { const p = routePath(r); if (p === location.pathname) { render(); return; } navTo(p); queueMicrotask(routeChanged); };
/* links to app pages (href="/users") open inside the app; new tab, Ctrl/⌘-click and downloads still work as usual */
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.closest('[contenteditable=true]')) return;
  const h = a.getAttribute('href');
  if (h === '#' || h === '') { e.preventDefault(); return; }   // action links (data-act) never change the address
  if (a.hasAttribute('data-act') || (a.target && a.target !== '_self') || a.hasAttribute('download') || !/^\/(?!\/)/.test(h) || /^\/(api|u)(\/|$)/.test(h)) return;
  e.preventDefault(); const u = new URL(h, location.origin);
  if (u.search) { navTo(u.pathname + u.search); queueMicrotask(routeChanged); } else go(u.pathname);
});
/* highlight the menu, set the breadcrumb and keep the address in step with the open page or tab */
function navMark() {
  const r = S.route, nk = navKey(r), own = NAV_PARENT[r] && !isClient();
  $$('#nav a').forEach(a => { const on = a.dataset.r === nk; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); navSync(); requestAnimationFrame(bnavSync);
  const [t, g] = TITLES[own ? r : nk] || TITLES[r] || [r, ''];
  $('#crumbs').innerHTML = `${g ? `<span class="cr-path">${esc(g)}</span><span class="cr-path">${ic('chevron-right', 'sm')}</span>` : ''}<b>${esc(t)}</b>`;
  document.title = `${t} · Square`;
  if (!own && NAV_AT[nk] && pathRoute() !== nk) setAddress('/' + nk);
  S.nk = nk; setTimeout(() => { const a = $('#nav a.on'); if (a) a.scrollIntoView({ block: 'nearest' }); }, 420);
}
function rerender() { const y = window.scrollY; $('#main').innerHTML = VIEWS[S.route](); if (navKey() !== S.nk) navMark(); afterRender(); window.scrollTo(0, y); }

/* ---------- table engine ---------- */
const TBL = {};
function table(id, cfg) {
  const prev = TBL[id] || (typeof tcRestore === 'function' ? tcRestore(id) : undefined);   // saved view (table customization)
  TBL[id] = { ...cfg, ps: prev?.ps || cfg.ps || 10, q: prev?.q || '', f: prev?.f || {}, sort: prev?.sort ?? cfg.sort ?? null, dir: prev?.dir || cfg.dir || 1, page: 1, sel: new Set(), hid: prev?.hid || new Set(cfg.hidden || []), thf: prev?.thf || {}, thOpen: !!prev?.thOpen, preset: prev?.preset || '' };
  const t = TBL[id];
  const tools = `<div class="toolbar">
    ${cfg.search !== false ? `<div class="input-ic">${ic('search', 'sm')}<input class="input" data-tsearch="${id}" placeholder="${cfg.ph || 'Search…'}" value="${esc(t.q)}"></div>` : ''}
    ${(cfg.filters || []).map(f => `<select class="select" data-tfilter="${id}" data-k="${f.k}" aria-label="${f.l}"><option value="">${f.l}: All</option>${f.opts.map(o => `<option ${t.f[f.k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`).join('')}
    <div class="grow"></div>${cfg.tools || ''}
    ${typeof tcButtons === 'function' ? tcButtons(id) : `<button class="btn sm icon" data-act="tcols" data-t="${id}" title="Columns">${ic('columns-3', 'sm')}</button>`}
    <button class="btn sm" data-act="texport" data-t="${id}" title="Export CSV">${ic('download', 'sm')}<span class="desk-only">Export</span></button>
  </div>`;
  return `<div class="card tblcard u-overflow-hidden" id="tbl-${id}">${cfg.title ? `<div class="card-h" style="padding-bottom:12px;border-bottom:1px solid var(--border)"><div><h3>${cfg.title}</h3>${cfg.sub ? `<p>${cfg.sub}</p>` : ''}</div>${cfg.hact || ''}</div>` : ''}${cfg.pre || ''}${cfg.toolbar === false ? '' : tools}<div id="tb-${id}">${tbody(id)}</div></div>`;
}
function tRows(id) {
  const t = TBL[id]; let rows = t.rows.slice();
  if (t.q) { const q = t.q.toLowerCase(); rows = rows.filter(r => (t.text ? t.text(r) : Object.values(r).join(' ')).toLowerCase().includes(q)); }
  for (const f of (t.filters || [])) { const v = t.f[f.k]; if (v) rows = rows.filter(r => f.fn ? f.fn(r, v) : String(r[f.k]) === v); }
  if (typeof tcThfFilter === 'function') rows = tcThfFilter(t, rows);   // column (header) filters
  if (t.sort) { const col = t.cols.find(c => c.k === t.sort); const sv = col?.sv || (r => r[t.sort]); rows.sort((a, b) => { const x = sv(a), y = sv(b); return (x > y ? 1 : x < y ? -1 : 0) * t.dir; }); }
  return rows;
}
function tbody(id) {
  const t = TBL[id]; const rows = tRows(id); const n = rows.length; const pages = Math.max(1, Math.ceil(n / t.ps));
  t.page = Math.min(t.page, pages); const slice = rows.slice((t.page - 1) * t.ps, t.page * t.ps);
  const cols = t.cols.filter(c => !t.hid.has(c.k));
  const allSel = slice.length && slice.every(r => t.sel.has(r[t.key]));
  const bulk = t.bulk && t.sel.size ? `<div class="bulkbar">${t.sel.size} selected<div class="grow"></div>${t.bulk.map(b => `<button class="btn sm" data-act="${b.act}" data-t="${id}">${b.ic ? ic(b.ic, 'sm') : ''}${b.l}</button>`).join('')}<button class="btn sm ghost" data-act="tclear" data-t="${id}">Clear</button></div>` : '';
  const pg = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - t.page) <= 1) pg.push(i); else if (pg[pg.length - 1] !== '…') pg.push('…');
  return `${bulk}<div class="tbl-wrap"><table class="t ${t.stack === false ? '' : 'stack-sm'}"><thead><tr>${t.bulk ? `<th class="cb"><input type="checkbox" data-tall="${id}" ${allSel ? 'checked' : ''} aria-label="Select all"></th>` : ''}${cols.map(c => `<th class="${c.sort !== false ? 'sortable' : ''} ${t.sort === c.k ? 'sorted' : ''} ${c.cls || ''}" ${c.sort !== false ? `data-act="tsort" data-t="${id}" data-k="${c.k}"` : ''} ${c.w ? `style="width:${c.w}"` : ''}>${c.l}${c.sort !== false ? `<span class="si">${t.sort === c.k ? (t.dir > 0 ? '▲' : '▼') : '↕'}</span>` : ''}</th>`).join('')}</tr>${t.thOpen && typeof tcThRow === 'function' ? tcThRow(id, cols) : ''}</thead>
  <tbody>${slice.length ? slice.map(r => `<tr class="${t.sel.has(r[t.key]) ? 'sel' : ''} ${t.open ? 'click' : ''}" ${t.open ? `data-act="${t.open}" data-id="${esc(r[t.key])}"` : ''}>${t.bulk ? `<td class="cb"><input type="checkbox" data-tsel="${id}" data-id="${esc(r[t.key])}" ${t.sel.has(r[t.key]) ? 'checked' : ''} aria-label="Select row"></td>` : ''}${cols.map(c => `<td class="${c.cls || ''}" data-l="${esc(c.l)}">${c.r ? c.r(r) : esc(r[c.k])}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length + 1}">${empty('No matching records', 'Try clearing a filter or changing the search.', 'search', `<button class="btn sm" data-act="treset" data-t="${id}">Clear filters</button>`)}</td></tr>`}</tbody></table></div>
  <div class="tfoot"><span>Showing ${n ? (t.page - 1) * t.ps + 1 : 0}–${Math.min(t.page * t.ps, n)} of ${n}</span><div class="row tight"><select class="select sm" style="width:auto" data-tps="${id}" aria-label="Rows per page">${[10, 25, 50].map(x => `<option ${x === t.ps ? 'selected' : ''}>${x}</option>`).join('')}</select><div class="pager"><button data-act="tpage" data-t="${id}" data-p="${t.page - 1}" ${t.page <= 1 ? 'disabled' : ''} aria-label="Previous">${ic('chevron-left', 'sm')}</button>${pg.map(p => p === '…' ? '<span class="faint">…</span>' : `<button class="${p === t.page ? 'on' : ''}" data-act="tpage" data-t="${id}" data-p="${p}">${p}</button>`).join('')}<button data-act="tpage" data-t="${id}" data-p="${t.page + 1}" ${t.page >= pages ? 'disabled' : ''} aria-label="Next">${ic('chevron-right', 'sm')}</button></div></div></div>`;
}
const tRefresh = id => { const el = $('#tb-' + id); if (el) el.innerHTML = tbody(id); if (TBL[id] && TBL[id].onRefresh) TBL[id].onRefresh(TBL[id]); if (typeof tcSave === 'function') tcSave(id); };

/* ---------- overlays ---------- */
let OK_FN = null, LAST_FOCUS = null;
function scrim(onclick = 'closeAll') { const s = document.createElement('div'); s.className = 'scrim'; s.dataset.act = onclick; document.body.appendChild(s); requestAnimationFrame(() => s.classList.add('in')); return s; }
function modal(title, body, o = {}) {
  closeAll(true); LAST_FOCUS = document.activeElement;
  scrim(); const m = document.createElement('div'); m.className = `modal ${o.size || ''}`; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
  OK_FN = o.onOk || null;
  m.innerHTML = `<div class="m-h"><div><h2>${title}</h2>${o.sub ? `<p>${o.sub}</p>` : ''}</div><button class="ibtn" data-act="closeAll" aria-label="Close">${ic('x')}</button></div><div class="m-b">${body}</div>${o.foot === false ? '' : `<div class="m-f">${o.foot || `<button class="btn" data-act="closeAll">Cancel</button><button class="btn ${o.danger ? 'danger' : 'primary'}" data-act="modalOk">${o.ok || 'Save'}</button>`}</div>`}`;
  document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('in'));
  setTimeout(() => { const f = m.querySelector('input:not([type=checkbox]),select,textarea,.btn.primary'); f && f.focus(); }, 60);
  AFTER.length && afterRender();
  return m;
}
function drawer(title, body, o = {}) {
  closeAll(true); LAST_FOCUS = document.activeElement;
  scrim(); const d = document.createElement('div'); d.className = `drawer ${o.wide ? 'wide' : ''}`; if (o.id) d.id = o.id; d.setAttribute('role', 'dialog');
  OK_FN = o.onOk || null;
  d.innerHTML = `<div class="m-h"><div><h2>${title}</h2>${o.sub ? `<p>${o.sub}</p>` : ''}</div><button class="ibtn" data-act="closeAll" aria-label="Close">${ic('x')}</button></div><div class="m-b">${body}</div>${o.foot ? `<div class="m-f">${o.foot}</div>` : ''}`;
  document.body.appendChild(d); requestAnimationFrame(() => d.classList.add('in'));
  afterRender();
  return d;
}
function closeAll(instant) {
  if (typeof bnPopHide === 'function') bnPopHide();
  $$('.modal,.drawer,.scrim,.menu,.cmdk').forEach(el => { el.classList.remove('in'); if (instant === true || el.classList.contains('menu') || el.classList.contains('cmdk')) el.remove(); else setTimeout(() => el.remove(), 260); });
  if (instant !== true && LAST_FOCUS) { try { LAST_FOCUS.focus(); } catch (e) { } }
}
function toast(msg, type = 'ok') {
  let w = $('.toasts'); if (!w) { w = document.createElement('div'); w.className = 'toasts'; w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
  const t = document.createElement('div'); t.className = `toast ${type}`; t.innerHTML = `${ic(type === 'ok' ? 'circle-check' : type === 'bad' ? 'circle-x' : type === 'warn' ? 'triangle-alert' : 'info')}<div>${msg}</div>`;
  [...w.children].filter(x => x.textContent === t.textContent).forEach(x => x.remove()); while (w.children.length > 3) w.firstElementChild.remove();   // no repeats, 4 at most
  w.appendChild(t); setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 3400);
}
function menu(anchor, items) {
  $$('.menu').forEach(m => m.remove());
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = items.map(i => i === '-' ? '<hr>' : i.h ? `<div class="mh">${i.h}</div>` : `<button class="${i.danger ? 'danger' : ''}" data-act="${i.act}" ${i.data || ''}>${i.ic ? ic(i.ic, 'sm') : ''}${i.l}${i.on ? `<span style="margin-left:auto;color:var(--accent)">${ic('check', 'sm')}</span>` : ''}</button>`).join('');
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect(); const mw = m.offsetWidth, mh = m.offsetHeight;
  let left = Math.min(r.left, innerWidth - mw - 10); let top = r.bottom + 6; if (top + mh > innerHeight - 10) top = Math.max(10, r.top - mh - 6);
  m.style.left = Math.max(10, left) + 'px'; m.style.top = top + 'px';
}
function reasonDlg(title, text, ok, then, o = {}) {
  modal(title, `${text ? `<p class="muted u-mb-14px">${text}</p>` : ''}${o.extra || ''}${field(o.label || 'Reason', ta({ id: 'reasonTxt', ph: o.ph || 'Mandatory — recorded in audit history', req: true }), { req: true })}`, { ok, danger: o.danger, size: 'sm', onOk: () => { then($('#reasonTxt').value); } });
}
function validate(scope) {
  let okv = true;
  $$('[data-required]', scope).forEach(el => {
    const f = el.closest('.field'); const prev = f && f.querySelector('.err'); prev && prev.remove();
    if (!String(el.value).trim()) { okv = false; el.style.borderColor = 'var(--bad)'; if (f) f.insertAdjacentHTML('beforeend', `<span class="err">This field is required</span>`); el.addEventListener('input', () => { el.style.borderColor = ''; const e = f && f.querySelector('.err'); e && e.remove(); }, { once: true }); }
  });
  return okv;
}

/* ---------- theme drawer ---------- */
const MODES = [['light', 'Light', '#F6F8FC', '#FFFFFF', '#040307'], ['dark', 'Dark', '#040307', '#0F1B36', '#F3F0FA'], ['system', 'Match system', 'linear-gradient(90deg,#F6F8FC 50%,#040307 50%)', '#9A99A6', '#6B6B76']];
const THEME_PRESETS = [['Square default', {}]];
const radios = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${PREF[k] === v ? 'on' : ''}" data-act="pref" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
const tsec = (t, sub, body) => `<div><div class="lbl-t">${t}</div>${sub ? `<div class="faint tiny" style="margin:2px 0 10px">${sub}</div>` : '<div style="height:8px"></div>'}${body}</div>`;
function themeBody() {
  return `<div class="col" style="gap:22px">
  ${tsec('Appearance', 'Square keeps one brand palette everywhere. Choose light or dark surfaces.', `<div class="theme-cards">${MODES.map(([k, l, bg, side, ink]) => `<button class="tcard ${PREF.mode === k ? 'on' : ''}" data-act="pref" data-k="mode" data-v="${k}"><div class="tprev" style="background:${bg}"><i style="background:${side};border-right:1px solid rgba(128,128,128,.2)"></i><div><span style="background:#1E40AF;width:55%"></span><span style="background:${ink};opacity:.22"></span><span style="background:${ink};opacity:.14;width:40%"></span></div></div>${l}</button>`).join('')}</div>`)}
  ${tsec('Navigation layout', 'Choose how you move between modules. Saved to your preferences; the current page stays open.', `<div class="nav-cards" role="radiogroup" aria-label="Navigation layout">${[['sidebar', 'Sidebar navigation', 'Modules in a sidebar on the left (default).'], ['bottom', 'Bottom navigation', 'A floating bar at the bottom, like iOS. More space for content.'], ['rail', 'Floating rail', 'A slim icon rail floating on the left; pages open beside it.']].map(([v, l, d]) => `<button class="ncard ${PREF.nav === v ? 'on' : ''}" role="radio" aria-checked="${PREF.nav === v}" data-act="pref" data-k="nav" data-v="${v}"><span class="nc-prev nc-${v}" aria-hidden="true"><i class="nc-bar"></i><span class="nc-body"><i></i><i></i><i></i></span><span class="nc-pill"><i></i><i></i><i></i><i></i></span></span><span class="nc-t"><b>${l}</b><small>${d}</small></span><span class="nc-check" aria-hidden="true">${ic('check', 'sm')}</span></button>`).join('')}</div>`)}
  ${tsec('Night schedule', 'Switch to dark automatically from 7 PM to 7 AM.', radios('night', [['off', 'Off'], ['auto', 'Automatic']]))}
  <div class="grid g2" style="gap:20px">
   ${tsec('Density', 'Row height in tables and lists.', radios('density', [['comfortable', 'Comfortable'], ['compact', 'Compact']]))}
   ${tsec('Text size', '', radios('font', [['sm', 'Small'], ['md', 'Default'], ['lg', 'Large'], ['xl', 'XL']]))}
   ${tsec('Sidebar', 'Icons only expands on hover.', radios('side', [['expanded', 'Expanded'], ['collapsed', 'Icons only']]))}
   ${tsec('Content width', '', radios('width', [['boxed', 'Boxed'], ['wide', 'Wide'], ['full', 'Full']]))}
   ${tsec('Motion', '', radios('motion', [['on', 'On'], ['off', 'Reduced']]))}
  </div>
  <div class="row u-gap-2">${btn('Export settings', { c: 'sm', ic: 'download', act: 'prefExport' })}${btn('Import settings', { c: 'sm', ic: 'upload', act: 'prefImport' })}${btn('Reset to default', { c: 'sm ghost', ic: 'refresh-cw', act: 'prefReset' })}</div>
  <div class="callout">${ic('info')}<div>Preferences are saved in this browser only. In the Laravel build they map to <span class="mono">user_preferences</span>.</div></div>
  </div>`;
}
Object.assign(ICONS, {
  'compass': '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>',
  'corner-down-left': '<polyline points="9 10 4 15 9 20"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>',
  'search-x': '<path d="m13.5 8.5-5 5"/><path d="m8.5 8.5 5 5"/><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
});
/* ---------- global search (command palette) — scoped with / filters: /c candidates, /b batches, /cl clients, /cu client master, /p pages, /a actions ---------- */
let CMD_SEL = 0;
const CMD = { scope: 'all' };
const CMD_SCOPES = [['all', 'All', 'search', ''], ['cand', 'Candidates', 'user', 'c'], ['batch', 'Batches', 'layers', 'b'], ['client', 'Clients', 'building-2', 'cl'], ['cust', 'Client Master', 'handshake', 'cu'], ['page', 'Pages', 'compass', 'p'], ['act', 'Actions', 'zap', 'a']];
const cmdScopes = () => CMD_SCOPES.filter(([k]) => !isClient() || ['all', 'cand', 'page', 'act'].includes(k)).filter(([k]) => k !== 'cust' || typeof cstAll === 'function');
const CMD_RKEY = 'sq.cmdRecent';
const cmdRecent = () => { try { return JSON.parse(SQ_STORE.getItem(CMD_RKEY) || '[]'); } catch (e) { return []; } };
const cmdRemember = x => { try { const L = cmdRecent().filter(r => !(r.act === x.act && r.data === x.data)); L.unshift({ s: x.s, l: x.l, ic: x.ic || (x.s === 'cust' ? 'handshake' : 'search'), av: x.av || '', act: x.act, data: x.data, sm: x.sm || '' }); SQ_STORE.setItem(CMD_RKEY, JSON.stringify(L.slice(0, 6))); } catch (e) { } };
const cmdHl = (t, q) => { const s = String(t), i = q ? s.toLowerCase().indexOf(q) : -1; return i < 0 ? esc(s) : `${esc(s.slice(0, i))}<mark>${esc(s.slice(i, i + q.length))}</mark>${esc(s.slice(i + q.length))}`; };
// all searchable records; f = [label, value] pairs searched in order, the first hit is shown as "matched on"
function cmdSource() {
  const cn = k => (clientBy(k) || {}).name || k;
  const cands = isClient() ? CANDS.filter(c => c.client === 'ZTX') : CANDS;
  const out = {
    act: isClient() ? [] : [['Candidate creation', 'user-plus', 'goNewCandidate', 'new candidate add case bgv data entry'], ['Create batch', 'layers', 'createBatch', 'create batch'], ['Compose email', 'pencil', 'emCompose', 'compose email mail send'], ['Toggle dark mode', 'moon', 'modeToggle', 'dark light theme mode'], ['Display settings', 'palette', 'theme', 'theme display settings']].filter(a => a[2] !== 'emCompose' || typeof emCompose === 'function').map(([l, i, a, k]) => ({ s: 'act', l, ic: i, act: a, f: [['', l], ['', k]] })),
    page: [...navFor(), ...moreFor()].flatMap(g => g.items.map(i => ({ s: 'page', l: i[1], ic: i[2], act: 'go', data: `data-r="${i[0]}"`, sm: g.g || '', f: [['', i[1]]] }))),
    cand: cands.map(c => ({ s: 'cand', l: c.name, av: c.name, act: 'openCand', data: `data-id="${c.id}"`, sm: `${c.id} · ${cn(c.client)}`, st: c.status, pri: c.priority === 'Urgent', created: c.created,
      f: [['', c.name], ['ID', c.id], ['Client', cn(c.client)], ['Client', c.client], ['Mobile', c.mobile], ['Email', c.email], ['PAN', c.pan], ['Status', c.status], ['Package', c.pkg], ['City', c.city]] })),
    batch: isClient() ? [] : BATCHES.map(b => ({ s: 'batch', l: b.id, ic: 'layers', act: 'openBatch', data: `data-id="${b.id}"`, sm: `${b.n} candidates · ${b.status}`, f: [['', b.id], ['Status', b.status]] })),
    client: isClient() ? [] : CLIENTS.map(x => ({ s: 'client', l: x.name, ic: 'building-2', act: 'openClient', data: `data-id="${x.code}"`, sm: x.code, f: [['', x.name], ['Code', x.code]] })),
    cust: isClient() || typeof cstAll !== 'function' ? [] : cstAll().map(x => ({ s: 'cust', l: x.name, logo: x, act: 'cstOpen', data: `data-id="${x.id}"`, sm: `${x.code} · ${x.status}`, f: [['', x.name], ['Code', x.code], ...(x.contacts || []).flatMap(p => [['Contact', p.name], ['Email', p.email], ['Phone', p.phone]])] })),
  };
  return out;
}
const cmdMatch = (x, q) => { // → [rank, label of matched field, matched value] or null
  for (let i = 0; i < x.f.length; i++) { const [lab, v] = x.f[i]; const s = String(v || '').toLowerCase(); if (!s) continue;
    const j = s.indexOf(q); if (j < 0) continue;
    const r = i === 0 ? (j === 0 ? 0 : s.includes(' ' + q) ? 1 : 2) : 3 + i * .01;
    return [r, lab, v]; }
  return null;
};
// the list: scope suggestions for "/x", otherwise grouped results
function cmdItems(q) {
  const raw = q.trim(), ql = raw.toLowerCase();
  if (/^\/\w*$/.test(raw)) { // filter suggestions
    const p = ql.slice(1);
    return cmdScopes().filter(([k, l, , px]) => k !== 'all' && (!p || px.startsWith(p) || l.toLowerCase().startsWith(p)))
      .sort((a, b) => (b[3] === p) - (a[3] === p))
      .map(([k, l, i, px]) => ({ g: 'Filter by', l, ic: i, act: 'cmdScope', data: `data-s="${k}"`, kb: '/' + px, sm: `Search ${l.toLowerCase()} only` }));
  }
  const src = cmdSource(), sc = CMD.scope, keys = sc === 'all' ? ['act', 'page', 'cand', 'batch', 'client', 'cust'] : [sc];
  const G = { act: 'Actions', page: 'Pages', cand: 'Candidates', batch: 'Batches', client: 'Clients', cust: 'Clients' };
  if (!ql) {
    const rec = cmdRecent().filter(r => sc === 'all' || r.s === sc).slice(0, sc === 'all' ? 5 : 4).map(r => ({ ...r, g: 'Recent', rec: true }));
    const def = sc === 'all' ? [...src.act, ...src.page.slice(0, 6)] : sc === 'cand' ? src.cand.slice().sort((a, b) => b.created - a.created).slice(0, 12) : src[sc].slice(0, 20);
    return [...rec, ...def.map(x => ({ ...x, g: sc === 'cand' ? 'Latest candidates' : G[x.s] }))];
  }
  CMD.counts = {};
  const out = [];
  keys.forEach(k => {
    const hits = src[k].map(x => { const m = cmdMatch(x, ql); return m ? { ...x, g: G[k], rank: m[0], why: m[1] ? `${m[1]}: ${m[2]}` : '' } : null; }).filter(Boolean).sort((a, b) => a.rank - b.rank);
    CMD.counts[k] = hits.length;
    const cap = sc === 'all' ? (k === 'cand' ? 6 : 4) : 60;
    out.push(...hits.slice(0, cap));
    if (sc === 'all' && hits.length > cap) out.push({ g: G[k], more: true, l: `See all ${hits.length} ${G[k].toLowerCase()}`, ic: 'arrow-right', act: 'cmdScope', data: `data-s="${k}" data-keep="1"` });
  });
  return out;
}
function cmdRender(q) {
  const box = $('.cmdk'); if (!box) return;
  const raw = q.trim(), ql = raw.toLowerCase(), items = cmdItems(q);
  CMD_SEL = Math.min(CMD_SEL, Math.max(0, items.length - 1)); let g = '';
  const lead = x => x.av ? av(x.av) : x.logo && typeof cstLogo === 'function' ? cstLogo(x.logo) : `<span class="ck-ic">${ic(x.ic || 'search', 'sm')}</span>`;
  const hq = /^\//.test(raw) ? '' : ql;
  box.querySelector('.cr').innerHTML = items.length ? items.map((x, i) => `${x.g !== g ? `<div class="cg">${(g = x.g) === 'Recent' ? ic('history', 'sm') : ''}${g}</div>` : ''}<div class="co ${i === CMD_SEL ? 'on' : ''} ${x.more ? 'more' : ''}" role="option" aria-selected="${i === CMD_SEL}" data-act="${x.act}" ${x.data || ''} data-i="${i}">
     ${x.more ? `<span class="ck-ic">${ic(x.ic, 'sm')}</span><span class="ck-t"><b>${esc(x.l)}</b></span>` : `${lead(x)}<span class="ck-t"><b>${cmdHl(x.l, hq)}</b>${x.why && !x.why.endsWith(': ' + x.l) ? `<small class="ck-why">${cmdHl(x.why, hq)}</small>` : x.sm ? `<small>${esc(x.sm)}</small>` : ''}</span>
     ${x.kb ? `<kbd>${esc(x.kb)}</kbd>` : ''}${x.pri ? '<span class="ck-urg">Urgent</span>' : ''}${x.st ? chip(x.st) : ''}<span class="ck-go">${ic('corner-down-left', 'sm')}</span>`}</div>`).join('')
    : `<div class="ck-empty">${ic('search-x', 'lg')}<b>No results for “${esc(raw)}”</b><span>${CMD.scope !== 'all' ? `Searching ${esc(cmdScopes().find(s => s[0] === CMD.scope)[1].toLowerCase())} only — <a href="#" data-act="cmdScope" data-s="all" data-keep="1">search everything</a>` : 'Try a name, ID, mobile, PAN or client · type <kbd>/</kbd> to filter'}</span></div>`;
  const tabs = box.querySelector('.ck-tabs');
  if (tabs) tabs.innerHTML = cmdScopes().map(([k, l, i, px]) => { const n = ql && !/^\//.test(raw) ? (k === 'all' ? Object.values(CMD.counts || {}).reduce((a, b) => a + b, 0) : (CMD.counts || {})[k]) : null;
    return `<button class="${CMD.scope === k ? 'on' : ''}" data-act="cmdScope" data-s="${k}" data-keep="1" title="${px ? `Type /${px}` : 'Search everything'}">${ic(i, 'sm')}${l}${n != null && (CMD.scope === 'all' || k === CMD.scope) ? `<em>${n}</em>` : ''}</button>`; }).join('');
  const chipEl = box.querySelector('.ck-scope'), s = cmdScopes().find(x => x[0] === CMD.scope);
  chipEl.hidden = CMD.scope === 'all'; chipEl.innerHTML = CMD.scope === 'all' ? '' : `${ic(s[2], 'sm')}${s[1]}<button data-act="cmdScope" data-s="all" data-keep="1" aria-label="Remove filter">${ic('x', 'sm')}</button>`;
  $('#cmdIn').placeholder = CMD.scope === 'all' ? 'Search anything… type / to filter' : CMD.scope === 'cand' ? 'Name, ID, mobile, email, PAN, client…' : `Search ${s[1].toLowerCase()}…`;
}
// "/c " (prefix + space) becomes a filter chip
function cmdInput(v) {
  const m = /^\/(\w+)\s+(.*)$/.exec(v);
  if (m) { const s = cmdScopes().find(x => x[3] === m[1].toLowerCase()); if (s) { CMD.scope = s[0]; $('#cmdIn').value = m[2]; v = m[2]; } }
  CMD_SEL = 0; cmdRender(v);
}
function openCmdk() {
  closeAll(true); scrim(); const c = document.createElement('div'); c.className = 'cmdk ck2'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Search');
  CMD.scope = 'all';
  c.innerHTML = `<div class="ci">${ic('search')}<span class="ck-scope" hidden></span><input id="cmdIn" placeholder="Search anything… type / to filter" autocomplete="off" spellcheck="false" aria-label="Search"><kbd>Esc</kbd></div>
   <div class="ck-tabs" role="tablist"></div>
   <div class="cr" role="listbox"></div>
   <div class="tfoot"><span><kbd>↑</kbd><kbd>↓</kbd>Move</span><span><kbd>↵</kbd>Open</span><span><kbd>Tab</kbd>Next filter</span><span><kbd>/c</kbd>Candidates</span><span class="ck-n">${CANDS.length} candidates indexed</span></div>`;
  document.body.appendChild(c); CMD_SEL = 0; cmdRender('');
  // remember what was opened
  c.addEventListener('click', e => { const o = e.target.closest('.co[data-act]'); if (!o || o.dataset.act === 'cmdScope') return; const x = cmdItems($('#cmdIn').value)[+o.dataset.i]; if (x && !x.more) cmdRemember(x); }, true);
  $('#cmdIn').focus();
}

/* ---------- chat widget (client portal) ---------- */
function chatWidget() { return `<div class="chat" id="chat"><button class="chat-btn" data-act="chatToggle" aria-label="Open assistant">${ic('bot', 'lg')}</button></div>`; }
const BOT = {
  'Status of Aravind Raman': 'Aravind Raman (CAN-26113) is <b>In Progress</b> — 6 of 8 checks complete. Employment 1 is awaiting HR response from Wipro (3rd follow-up sent today). Expected completion: 28 Nov.',
  'Pending documents': 'You have <b>2 candidates</b> marked Insufficient: Keerthana Shetty (relieving letter) and Manoj Chandran (UG degree certificate). You can upload, waive or stop the check from the Insufficiency page.',
  'TAT this month': 'Your November on-time rate is <b>93.4%</b> across 58 completed candidates. Average TAT 7.8 working days.',
  'Download latest reports': '3 reports were delivered this week. Open <b>Reports</b> to download the password-protected PDFs.',
};

/* ---------- global events ---------- */
const ACT = {
  go: el => { closeAll(true); go(el.dataset.r); },
  navOpen: () => document.documentElement.classList.toggle('nav-open'),
  closeAll: () => { closeAll(); document.documentElement.classList.remove('nav-open'); },
  collapse: () => setPref('side', PREF.side === 'collapsed' ? 'expanded' : 'collapsed'),
  modeToggle: () => { PREF.night = 'off'; setPref('mode', resolvedMode() === 'light' ? 'dark' : 'light'); closeAll(true); const b = $('[data-act=modeToggle]'); if (b) b.innerHTML = ic(resolvedMode() === 'light' ? 'moon' : 'sun'); },
  theme: () => drawer('Display settings', themeBody(), { id: 'themeDrawer', sub: 'Applies instantly to this browser', foot: `<button class="btn" data-act="prefReset">Reset to default</button><button class="btn primary" data-act="closeAll">Done</button>` }),
  pref: el => setPref(el.dataset.k, el.dataset.v),
  prefReset: () => { PREF = { ...PREF_DEF }; applyTheme(); refreshCharts(); $('#themeDrawer .m-b').innerHTML = themeBody(); toast('Display preferences reset'); },
  cmdk: () => openCmdk(),
  roleMenu: el => menu(el, [{ h: 'View the app as… (demo role switcher)' }, ...ROLES.map(r => ({ l: `${r.name} — ${r.person}`, ic: ['clientadmin', 'clientuser'].includes(r.id) ? 'globe' : 'user', act: 'setRole', data: `data-v="${r.id}"`, on: S.role === r.id }))]),
  setRole: el => { S.role = el.dataset.v; closeAll(true); $('#root').innerHTML = ''; const r = ROLES.find(x => x.id === S.role); go(isClient() ? 'portal' : 'dashboard'); toast(`Now viewing as <b>${r.name}</b> · scope: ${r.scope}`, 'info'); },
  userMenu: el => menu(el, [{ h: ROLES.find(r => r.id === S.role).person }, { l: 'My profile & MFA', ic: 'user', act: 'profile' }, { l: 'Display settings', ic: 'palette', act: 'theme' }, { l: 'Keyboard shortcuts', ic: 'circle-help', act: 'shortcuts' }, ...(moreFor().length ? [{ l: 'More pages', ic: 'layout-grid', act: 'morePages' }] : []), '-', { l: 'Change password', ic: 'key-round', act: 'sqChangePw' }, '-', { l: 'Sign out', ic: 'log-out', act: 'sqSignOut', danger: true }]),
  profile: () => modal('My profile', `<div class="row u-mb-4">${av(ROLES.find(r => r.id === S.role).person, 'lg')}<div><h3>${ROLES.find(r => r.id === S.role).person}</h3><p class="muted">${ROLES.find(r => r.id === S.role).name}</p></div></div><div class="form-grid">${field('Email', inp({ v: 'user@voltechhr.in' }))}${field('Mobile', inp({ v: '+91 98400 00000' }))}${field('Language', sel(['English', 'தமிழ் (Tamil)', 'हिन्दी (Hindi)']))}${field('Notification digest', sel(['Real-time', 'Hourly', 'Daily 9:00']))}</div><hr class="divider">${sw('Two-factor authentication (TOTP)', true)}<p class="hint faint tiny u-mt-6px">Accounts are disabled after 45 days of inactivity or HR exit.</p>`, { ok: 'Save profile', onOk: () => toast('Profile saved') }),
  shortcuts: () => modal('Keyboard shortcuts', `<div class="kv">${[['Ctrl / ⌘ + K', 'Command palette & global search'], ['G then D', 'Go to Dashboard'], ['G then C', 'Go to Candidates'], ['G then Q', 'Go to QC Review'], ['N', 'New candidate'], ['T', 'Display settings'], ['Esc', 'Close dialog / drawer']].map(([k, v]) => `<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`).join('')}</div>`, { foot: `<button class="btn primary" data-act="closeAll">Got it</button>`, size: 'sm' }),
  quickAdd: el => menu(el, quickItems()),
  modalOk: () => { const sc = $('.modal') || $('.drawer'); if (!validate(sc)) { toast('Please complete the required fields', 'warn'); return; } const f = OK_FN; closeAll(); f && f(); },
  tab: el => { const g = el.closest('[data-tabs]').dataset.tabs; S.tab[g] = el.dataset.tab; if (TAB_HANDLERS[g]) TAB_HANDLERS[g](el.dataset.tab); else rerender(); },
  seg: el => { const w = el.closest('[data-seg]'); $$('button', w).forEach(b => b.classList.toggle('on', b === el)); S.tab['seg-' + w.dataset.seg] = el.dataset.v; if (SEG_HANDLERS[w.dataset.seg]) SEG_HANDLERS[w.dataset.seg](el.dataset.v); },
  tsort: el => { const t = TBL[el.dataset.t]; if (t.sort === el.dataset.k) t.dir *= -1; else { t.sort = el.dataset.k; t.dir = 1; } tRefresh(el.dataset.t); },
  tpage: el => { TBL[el.dataset.t].page = +el.dataset.p; tRefresh(el.dataset.t); },
  tclear: el => { TBL[el.dataset.t].sel.clear(); tRefresh(el.dataset.t); },
  treset: el => { const t = TBL[el.dataset.t]; t.q = ''; t.f = {}; $$(`[data-tfilter="${el.dataset.t}"]`).forEach(s => s.value = ''); const s = $(`[data-tsearch="${el.dataset.t}"]`); if (s) s.value = ''; tRefresh(el.dataset.t); },
  tcols: el => { const t = TBL[el.dataset.t]; menu(el, [{ h: 'Show columns' }, ...t.cols.map(c => ({ l: c.l || c.k, act: 'tcol', data: `data-t="${el.dataset.t}" data-k="${c.k}"`, on: !t.hid.has(c.k) }))]); },
  tcol: el => { const t = TBL[el.dataset.t]; t.hid.has(el.dataset.k) ? t.hid.delete(el.dataset.k) : t.hid.add(el.dataset.k); tRefresh(el.dataset.t); $$('.menu').forEach(m => m.remove()); },
  texport: el => { const t = TBL[el.dataset.t]; const rows = tRows(el.dataset.t); const cols = t.cols.filter(c => !t.hid.has(c.k) && c.k !== 'act'); const csv = [cols.map(c => `"${(c.l || c.k).replace(/"/g, '""')}"`).join(','), ...rows.map(r => cols.map(c => `"${String(c.csv ? c.csv(r) : (r[c.k] instanceof Date ? fmtD(r[c.k]) : r[c.k] ?? '')).replace(/"/g, '""')}"`).join(','))].join('\n'); try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `${el.dataset.t}-export.csv`; a.click(); } catch (e) { } try { navigator.clipboard.writeText(csv); } catch (e) { } toast(`Exported ${rows.length} rows (CSV) · bulk exports are audited`); },
  chatToggle: () => { const c = $('#chat'); const w = c.querySelector('.chat-win'); if (w) { w.remove(); return; } c.insertAdjacentHTML('afterbegin', `<div class="chat-win"><div class="chat-h">${ic('bot')}<div><b>BGV Assistant</b><div class="tiny" style="opacity:.8">Answers only from Zentrix data · tenant-filtered</div></div><button class="ibtn" style="color:#fff;margin-left:auto" data-act="chatToggle" aria-label="Close">${ic('x')}</button></div><div class="chat-b" id="chatB"><div class="bub bot">Hi Rahul 👋 I can answer questions about your candidates, batches, TAT and reports.</div><div class="quick">${Object.keys(BOT).map(k => `<button data-act="chatQ" data-q="${esc(k)}">${k}</button>`).join('')}</div></div><form class="chat-f" data-form="chat"><input class="input" id="chatIn" placeholder="Ask about a candidate or batch…"><button class="btn primary icon" aria-label="Send">${ic('send-horizontal', 'sm')}</button></form></div>`); },
  chatQ: el => chatSend(el.dataset.q),
};
function chatSend(q) { const b = $('#chatB'); if (!b) return; b.insertAdjacentHTML('beforeend', `<div class="bub me">${esc(q)}</div>`); const a = BOT[q] || `I matched your question to the <b>candidate status</b> intent. ${CANDS.filter(c => c.client === 'ZTX').length} Zentrix candidates are active; open Track Candidates for the full list.`; setTimeout(() => { b.insertAdjacentHTML('beforeend', `<div class="bub bot">${a}</div>`); b.scrollTop = 1e6; }, 450); b.scrollTop = 1e6; }
const TAB_HANDLERS = {}, SEG_HANDLERS = {};
ACT.goBack = () => { if (NAVH.i > 0) history.back(); else go(homeRoute()); };
ACT.bnavGrp = (el, e) => {
  const kb = !e || e.detail === 0;
  if (BNP.g === el.dataset.g && !kb) { if (!bnHover()) bnPopHide(); return; } // hover already opened it; a tap toggles
  bnPopShow(el, kb);
};
ACT.navGroup = el => {
  const grp = el.closest('.nav-group'), box = grp.querySelector('.nav-items');
  const open = !grp.classList.contains('open');
  S.navOpen[el.dataset.g] = open; try { SQ_STORE.setItem('sq.navopen', JSON.stringify(S.navOpen)); } catch (_) {}
  el.setAttribute('aria-expanded', open);
  const still = PREF.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (box._end) box.removeEventListener('transitionend', box._end);
  if (still) { box.style.height = ''; grp.classList.toggle('open', open); return; }
  // animate between the measured content height and 0, then hand back to CSS (auto / 0)
  box.style.height = (open ? 0 : box.scrollHeight) + 'px';
  void box.offsetHeight;
  grp.classList.toggle('open', open);
  box.style.height = (open ? box.scrollHeight : 0) + 'px';
  box._end = e => { if (e.target !== box || e.propertyName !== 'height') return; box.style.height = ''; box.removeEventListener('transitionend', box._end); box._end = null; };
  box.addEventListener('transitionend', box._end);
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!e.target.closest('.menu') && !(el && ['roleMenu', 'userMenu', 'quickAdd', 'tcols', 'rowMenu', 'menuOpen'].includes(el.dataset.act))) $$('.menu').forEach(m => m.remove());
  if (e.target.closest('#nav a')) document.documentElement.classList.remove('nav-open');
  if (e.target.closest('#bnPop a')) bnPopHide();
  else if (BNP.g && !e.target.closest('#bnPop,.bn-grp')) bnPopHide();
  if (!el) return;
  const a = el.dataset.act;
  if (el.tagName === 'TR' && e.target.closest('input,button,a,select')) return;
  if (ACT[a]) { if (el.tagName === 'A' || el.tagName === 'BUTTON' || el.tagName === 'FORM') e.preventDefault(); ACT[a](el, e); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.tsearch) { TBL[t.dataset.tsearch].q = t.value; TBL[t.dataset.tsearch].page = 1; tRefresh(t.dataset.tsearch); }
  if (t.id === 'cmdIn') cmdInput(t.value);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.tfilter) { TBL[t.dataset.tfilter].f[t.dataset.k] = t.value; TBL[t.dataset.tfilter].page = 1; tRefresh(t.dataset.tfilter); }
  if (t.dataset.tps) { TBL[t.dataset.tps].ps = +t.value; TBL[t.dataset.tps].page = 1; tRefresh(t.dataset.tps); }
  if (t.dataset.tsel) { const s = TBL[t.dataset.tsel].sel; t.checked ? s.add(t.dataset.id) : s.delete(t.dataset.id); tRefresh(t.dataset.tsel); }
  if (t.dataset.tall) { const id = t.dataset.tall, tb = TBL[id]; const rows = tRows(id).slice((tb.page - 1) * tb.ps, tb.page * tb.ps); rows.forEach(r => t.checked ? tb.sel.add(r[tb.key]) : tb.sel.delete(r[tb.key])); tRefresh(id); }
  if (t.dataset.change && ACT[t.dataset.change]) ACT[t.dataset.change](t, e);
});
document.addEventListener('submit', e => { const f = e.target; e.preventDefault(); if (f.dataset.form === 'chat') { const i = $('#chatIn'); if (i.value.trim()) { chatSend(i.value.trim()); i.value = ''; } } else if (f.dataset.form && ACT[f.dataset.form]) ACT[f.dataset.form](f, e); });
let gPending = false;
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || !!document.activeElement?.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!['login', 'invite'].includes(S.route)) openCmdk(); return; }
  if (e.key === 'Escape') { closeAll(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.matches?.('[role=link][data-act]')) { e.preventDefault(); document.activeElement.click(); return; }
  if ($('.cmdk')) {
    const n = $$('.cmdk .co').length;
    if (e.key === 'ArrowDown') { e.preventDefault(); CMD_SEL = (CMD_SEL + 1) % n; cmdRender($('#cmdIn').value); $('.cmdk .co.on')?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'ArrowUp') { e.preventDefault(); CMD_SEL = (CMD_SEL - 1 + n) % n; cmdRender($('#cmdIn').value); $('.cmdk .co.on')?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); $('.cmdk .co.on')?.click(); }
    if (e.key === 'Tab') { e.preventDefault(); const L = cmdScopes().map(x => x[0]), i = L.indexOf(CMD.scope); CMD.scope = L[(i + (e.shiftKey ? L.length - 1 : 1)) % L.length]; CMD_SEL = 0; cmdRender($('#cmdIn').value); }
    if (e.key === 'Backspace' && !$('#cmdIn').value && CMD.scope !== 'all') { e.preventDefault(); CMD.scope = 'all'; CMD_SEL = 0; cmdRender(''); }
    return;
  }
  if (typing || ['login', 'invite'].includes(S.route)) return;
  // "/" anywhere opens search with the filter started: type c → /c candidates
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !$('.modal,.drawer,.em-win')) { e.preventDefault(); openCmdk(); const i = $('#cmdIn'); i.value = '/'; cmdInput('/'); return; }
  if (gPending) { gPending = false; const m = { d: 'dashboard', c: 'candidates', q: 'qc', b: 'batches', r: 'reports', m: 'mis' }[e.key.toLowerCase()]; if (m) go(m); return; }
  if (e.key.toLowerCase() === 'g') { gPending = true; setTimeout(() => gPending = false, 900); }
  if (e.key.toLowerCase() === 't') ACT.theme();
  if (e.key === '?') ACT.shortcuts();
});
ACT.cmdScope = el => { CMD.scope = el.dataset.s; const i = $('#cmdIn'); if (!el.dataset.keep && /^\//.test(i.value)) i.value = ''; CMD_SEL = 0; cmdRender(i.value); i.focus(); };
window.addEventListener('sq:route', render);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (PREF.mode === 'system') { applyTheme(); refreshCharts(); } });
new MutationObserver(() => { if (PREF.mode === 'system') { const m = resolvedMode(); if (document.documentElement.dataset.mode !== m) { applyTheme(); refreshCharts(); } } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
const VIEWS = {};
ACT.morePages = () => { closeAll(true); modal('More pages', `<div class="more-pg">${moreFor()[0].items.map(i => `<button type="button" class="btn" data-act="moreGo" data-r="${i[0]}">${ic(i[2], 'sm')}${esc(i[1])}</button>`).join('')}</div>`, { sub: 'Pages that are not in the main menu', foot: '<button class="btn" data-act="closeAll">Close</button>' }); };
ACT.moreGo = el => { const r = el.dataset.r; closeAll(true); go(r); };

/* ================= VIEWS 1: dashboard, intake, duplicates, candidates, case file ================= */
const G = g => CANDS.filter(c => c.group === g);
const active = () => CANDS.filter(c => c.group !== 'Terminal');
const scoped = () => S.role === 'dataentry' ? CANDS.filter(c => c.de === 'Lakshmi Venkat' || c.group === 'Documents') : S.role === 'executive' ? CANDS.filter(c => c.checks.some(k => k.assignee === 'Deepak Thangaraj')) : CANDS;
const days14 = [...Array(14)].map((_, i) => fmtDs(dAdd(TODAY, i - 13)));
const series = (base, amp, n = 14) => [...Array(n)].map((_, i) => Math.max(0, Math.round(base + Math.sin(i * .9) * amp + (rnd() - .5) * amp)));

/* ===== dashboard · invoice overview (dark card: status ring + monthly billing) ===== */
const lakh = n => `₹${(n / 1e5).toFixed(n >= 1e6 ? 1 : 2)} L`;
function fxInvoices() {
  const amt = i => i.base + i.pass;
  const ST = [['Paid', 'paid', 'circle-check'], ['Sent', 'sent', 'send'], ['Overdue', 'over', 'triangle-alert'], ['Draft', 'draft', 'pencil'], ['Disputed', 'disp', 'scale']];
  const groups = ST.map(([s, k, i]) => { const l = INVOICES.filter(x => x.status === s); return { s, k, i, n: l.length, v: l.reduce((a, x) => a + amt(x), 0) }; }).filter(g => g.n);
  const total = INVOICES.length, billed = INVOICES.reduce((a, x) => a + amt(x), 0);
  const val = s => (groups.find(g => g.s === s) || { v: 0 }).v;
  // segmented ring: one rounded arc per status, gaps between them, count on each arc
  const R = 78, SW = 20, C = 2 * Math.PI * R, GAP = SW + 12, free = C - GAP * groups.length;
  let at = 0;
  const arcs = groups.map((g, k) => {
    const len = Math.max(6, free * g.n / total), mid = at + len / 2, a = mid / C * 2 * Math.PI - Math.PI / 2;
    const out = `<circle class="inv-arc ${g.k}" cx="100" cy="100" r="${R}" pathLength="${C.toFixed(2)}" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}" style="--i:${k};--len:${len.toFixed(2)}" data-tt="${g.s}|${g.n} invoice${g.n === 1 ? '' : 's'} · ${lakh(g.v)}"></circle>
      <text class="inv-n ${g.k}" x="${(100 + R * Math.cos(a)).toFixed(1)}" y="${(100 + R * Math.sin(a)).toFixed(1)}" style="--i:${k}">${g.n}</text>`;
    at += len + GAP; return out;
  }).join('');
  // monthly billing: stacked pills per month (collected · outstanding · overdue)
  const mo = k => new Date(TODAY.getFullYear(), TODAY.getMonth() - k, 1).toLocaleDateString('en-GB', { month: 'short' });
  const hist = [[7.6, 1.4, .3], [8.4, 1.2, .2], [8.1, 1.9, .4], [9.6, 1.6, .2], [10.2, 2.1, .5], [10.9, 1.8, .3]];
  const now = [val('Paid') / 1e5, (val('Sent') + val('Draft') + val('Disputed')) / 1e5, val('Overdue') / 1e5];
  const months = [...hist, now].map((v, k) => ({ l: mo(6 - k), v, t: v[0] + v[1] + v[2] }));
  const top = Math.ceil(Math.max(...months.map(m => m.t)) / 5) * 5;
  const bars = months.map((m, k) => `<div class="inv-col ${k === 6 ? 'on' : ''}" style="--i:${k}" data-tt="${m.l}|Billed ₹${m.t.toFixed(1)} L|Collected ₹${m.v[0].toFixed(1)} L · Outstanding ₹${m.v[1].toFixed(1)} L · Overdue ₹${m.v[2].toFixed(1)} L"><div class="inv-stk">${[['c', 0], ['o', 1], ['x', 2]].map(([c, j]) => m.v[j] ? `<i class="${c}" style="height:${(m.v[j] / top * 100).toFixed(1)}%"></i>` : '').join('')}</div><span>${m.l}</span></div>`).join('');
  const growth = Math.round((months[6].t / months[5].t - 1) * 100);
  return `<section class="fx-inv-w">
   <button class="fx-inv-go" data-act="go" data-r="billing" aria-label="Open billing" title="Open billing">${ic('arrow-up-right')}</button>
   <div class="fx-inv">
    <div class="inv-ring-w">
     <h2>Invoice overview</h2>
     <div class="inv-ring">
      <svg viewBox="0 0 200 200" role="img" aria-label="${groups.map(g => `${g.n} ${g.s}`).join(', ')}">${arcs}</svg>
      <div class="inv-total"><small>Invoices</small><b>${total}</b><span>this cycle</span></div>
     </div>
     <ul class="inv-leg">${groups.map(g => `<li class="${g.k}"><i></i><span>${g.s}</span><b>${lakh(g.v)}</b></li>`).join('')}</ul>
    </div>
    <div class="inv-main">
     <div class="inv-mh"><div><h3>Monthly billing</h3><p>Collected, outstanding and overdue · last 7 months</p></div><div class="inv-big"><b>${lakh(billed)}</b><span class="${growth >= 0 ? 'up' : 'dn'}">${growth >= 0 ? '↑' : '↓'} ${Math.abs(growth)}% vs ${months[5].l}</span></div></div>
     <div class="inv-chart"><div class="inv-y">${[top, top * .75, top / 2, top / 4, 0].map(v => `<span>${v ? v.toFixed(v % 1 ? 1 : 0) + 'L' : '0'}</span>`).join('')}</div><div class="inv-bars">${bars}</div></div>
     <div class="inv-key"><span><i class="c"></i>Collected</span><span><i class="o"></i>Outstanding</span><span><i class="x"></i>Overdue</span></div>
     <div class="inv-kpis">
      <div><small>Billed this cycle</small><b>${lakh(billed)}</b></div>
      <div><small>Collected</small><b>${lakh(val('Paid'))}</b></div>
      <div><small>Outstanding</small><b>${lakh(val('Sent') + val('Draft') + val('Disputed'))}</b></div>
      <div class="over"><small>Overdue</small><b>${lakh(val('Overdue'))}</b></div>
     </div>
    </div>
   </div>
  </section>`;
}
VIEWS.dashboard = () => {
  const r = ROLES.find(x => x.id === S.role);
  const c = scoped(); const act = c.filter(x => x.group !== 'Terminal');
  const paused = x => x.group === 'Waiting on client';
  const run = act.filter(x => !paused(x));
  const breach = run.filter(x => x.pct >= 100), risk = run.filter(x => x.pct >= 70 && x.pct < 100);
  const pending = c.filter(x => x.group === 'Documents'), inprog = c.filter(x => x.group === 'Verification' || x.group === 'QC');
  const waiting = c.filter(paused), done = c.filter(x => x.group === 'Terminal'), inQc = c.filter(x => x.group === 'QC');
  /* why a case needs attention — most urgent first */
  const why = x => x.status === 'Verified – Discrepancy' || x.status === 'Negative' ? ['Adverse · needs approval', 'bad', 0]
    : x.group !== 'Terminal' && !paused(x) && x.pct >= 100 ? ['TAT breached', 'bad', 1]
    : x.status === 'QC Rejected' ? ['QC rejected', 'bad', 2]
    : x.status === 'Insufficient' ? ['Insufficient · client action', 'pause', 3]
    : x.group !== 'Terminal' && !paused(x) && x.pct >= 90 ? ['At risk · L2', 'warn', 4]
    : x.status === 'Resubmission Required' ? ['Resubmission needed', 'warn', 5]
    : x.status === 'Clarification Required' ? ['Clarification needed', 'warn', 6]
    : x.group !== 'Terminal' && !paused(x) && x.pct >= 70 ? ['At risk · L1', 'warn', 7] : null;
  const attn = c.filter(why).map(x => { const w = why(x); return { ...x, why: w[0], whyT: w[1], whyK: w[2] }; }).sort((a, b) => a.whyK - b.whyK || b.pct - a.pct);
  const stages = [
    ['Intake', 9, 'Email, portal, Excel, internal', 'intake'],
    ['Documents', pending.length, 'Collection & DE calls', 'collection'],
    ['Batched', c.filter(x => x.status === 'Batched').length, 'Awaiting allocation', 'allocation'],
    ['Verification', c.filter(x => x.group === 'Verification' && x.status !== 'Batched').length, 'API, HR, institution, field', 'verification'],
    ['Waiting on client', waiting.length, 'SLA paused', 'insufficiency'],
    ['QC review', inQc.length, 'Quality check', 'qc'],
    ['Completed', done.length, 'Report & close', 'reports'],
  ];
  const myQ = {
    dataentry: [['Calls due today (Day 1–3)', 14, 'phone-call', 'collection'], ['Documents to review', 9, 'file-text', 'collection'], ['Ready to batch', 6, 'layers', 'batches'], ['Low-confidence OCR to validate', 4, 'scan-line', 'intake']],
    crt: [['Batches to allocate', 3, 'git-branch-plus', 'allocation'], ['Insufficiency – inform client', 5, 'circle-pause', 'insufficiency'], ['Client queries open', 2, 'mail', 'insufficiency'], ['Third-party follow-ups today', 4, 'send', 'thirdparty']],
    qc: [['Cases to assign to reviewers', 6, 'user-check', 'qc'], ['Awaiting my review', 8, 'clipboard-check', 'qc'], ['Adverse – exception approval', 2, 'shield-alert', 'qc'], ['5% senior re-review sample', 3, 'repeat-2', 'qcanalytics']],
    executive: [['My open checks', 27, 'shield-check', 'verification'], ['Follow-ups due today', 5, 'send', 'thirdparty'], ['QC returned to me', 2, 'circle-x', 'verification'], ['Field tasks awaiting vendor', 3, 'truck', 'vendors']],
  }[S.role] || [['Pending approvals (maker-checker)', 3, 'key-round', 'users'], ['L3/L4 escalations', breach.length, 'siren', 'sla'], ['Reports awaiting checker', 4, 'file-check-2', 'reports'], ['Unmapped client emails', 1, 'mail', 'intake']];
  const slaRows = [['On track (< 70%)', run.filter(x => x.pct < 70).length, 'var(--ok-fill)'], ['At risk · L1 (70–90%)', run.filter(x => x.pct >= 70 && x.pct < 90).length, 'var(--warn-fill)'], ['At risk · L2 (90–100%)', run.filter(x => x.pct >= 90 && x.pct < 100).length, '#C98A10'], ['Breached (≥ 100%)', breach.length, 'var(--bad-fill)'], ['Paused · waiting on client', waiting.length, 'var(--pause-fill)']];
  const hr = TODAY.getHours();
  const lead = ['superadmin', 'manager', 'teamlead', 'crt'].includes(S.role);
  const activity = card('Recent activity', `<div class="timeline">${[['ok', 'QC approved 4 checks', 'Anitha K · CAN-26162 · Zentrix', '4 min ago'], ['bad', 'QC rejected Employment 1', 'Tarun Gupta · data entry error logged against Ramesh B', '22 min'], ['', 'Batch BGV-ZTX-20261124-001 forwarded to CRT', 'Lakshmi V · 6 candidates · Standard', '38 min'], ['pause', 'SLA paused — Insufficient', 'Keerthana Shetty · Day 3 call unanswered', '41 min'], ['warn', 'L2 escalation to Team Lead', 'Employment check at 91% TAT · Wipro HR', '1 hr'], ['ok', 'Report RPT-CFT-0219 v1 delivered', 'Password PDF via Zoho Mail + portal', '2 hr']].map(([t, b, p, tm]) => `<div class="tl ${t}"><div class="row between nowr"><b>${b}</b><time>${tm}</time></div><p>${p}</p></div>`).join('')}</div>`, { act: `<button class="btn sm ghost" data-act="go" data-r="audit">Audit log</button>` });
  const greet = `Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}`;
  const dk = (cls, l, v, i, sub, act) => `<button class="dk ${cls}" ${act}><span class="dk-shape" aria-hidden="true"></span><span class="dk-ic">${ic(i)}</span><span class="dk-l">${l}</span><span class="dk-v">${v}</span><span class="dk-s">${sub}</span><span class="dk-go">${ic('arrow-right')}</span></button>`;
  const pcol = ['#FED7AA', 'var(--warn-fill)', '#2563EB', 'var(--accent)', 'var(--pause-fill)', '#0B1F4D', 'var(--sq-orange-200)'];
  const tot = stages.reduce((x, st) => x + st[1], 0) || 1;
  const mo = k => new Date(TODAY.getFullYear(), TODAY.getMonth() - k, 1).toLocaleDateString('en-GB', { month: 'short' });
  const closedM = [34, 41, 38, 47, 44, 52, 58];
  const tatW = [9.6, 9.2, 9.4, 8.7, 8.5, 8.1, 7.8];
  const spark = vals => { const w = 240, h = 86, mx = Math.max(...vals), mn = Math.min(...vals); const pts = vals.map((v, i) => [Math.round(8 + i * ((w - 16) / (vals.length - 1))), Math.round(12 + (mx - v) / ((mx - mn) || 1) * (h - 30))]); const d = pts.map(q => q.join(',')).join(' ');
    return `<svg class="fx-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="fxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2563EB" stop-opacity=".32"/><stop offset="1" stop-color="#2563EB" stop-opacity="0"/></linearGradient></defs><polygon points="${pts[0][0]},${h} ${d} ${pts[pts.length - 1][0]},${h}" fill="url(#fxg)"/><polyline points="${d}" pathLength="1" fill="none" stroke="#1E40AF" stroke-width="2.2" stroke-linejoin="round"/>${pts.map((q, k) => `<g class="fx-pt" data-tt="${k === vals.length - 1 ? 'This week' : `${vals.length - 1 - k} wk ago`}|${vals[k]} days average"><circle class="hit" cx="${q[0]}" cy="${q[1]}" r="13" fill="transparent"/><circle class="v" cx="${q[0]}" cy="${q[1]}" r="3.6" fill="#fff" stroke="#1E40AF" stroke-width="2"/></g>`).join('')}</svg>`; };
  const mxC = Math.max(...closedM);
  const segs = [['Breached', breach.length, 'var(--bad-fill)'], ['At risk', risk.length, 'var(--warn-fill)'], ['Paused', waiting.length, 'var(--pause-fill)']];
  const segT = segs.reduce((a, x) => a + x[1], 0) || 1;
  return `<div class="fx-head">${phIntro()}<h1>Dashboard</h1><p>${greet}, ${esc(r.person.split(' ')[0])}. ${act.length} cases are moving through verification right now.</p></div>
   <div class="row nowr">${btn('', { c: 'fx-ib', act: 'go', data: 'data-r="sla" aria-label="SLA settings"', ic: 'sliders-horizontal' })}</div></div>

  <div class="fx-kpis">
   <div class="fx-kpi" data-act="dashAttn" role="button" tabindex="0"><div class="fx-kh"><span>Needs attention</span><i class="fx-ki bad">${ic('triangle-alert', 'sm')}</i></div><div class="fx-kv">${attn.length}<small>cases</small></div><div class="fx-kt bad">↑ <b>${breach.length}</b> breached TAT</div>
    <div class="fx-viz fx-split"><div class="fx-sbar">${segs.map(([l, n, col]) => `<i style="flex:${Math.max(n, .4)};background:${col}" data-tt="${l}|${n} case${n === 1 ? '' : 's'} · ${Math.round(n / segT * 100)}%"></i>`).join('')}</div>${segs.map(([l, n, col]) => `<div class="fx-sl"><span><i style="background:${col}"></i>${l}</span><b>${n}</b><em>${Math.round(n / segT * 100)}%</em></div>`).join('')}</div></div>
   <div class="fx-kpi" data-act="dashGroup" data-v="Terminal" role="button" tabindex="0"><div class="fx-kh"><span>Cases closed this month</span><i class="fx-ki">${ic('calendar', 'sm')}</i></div><div class="fx-kv">${closedM[6]}</div><div class="fx-kt ok">↑ <b>11.5%</b> from last month</div>
    <div class="fx-viz fx-bars">${closedM.map((v, k) => `<div data-tt="${mo(6 - k)}|${v} cases closed${k ? ` · ${v >= closedM[k - 1] ? '↑' : '↓'} ${Math.abs(v - closedM[k - 1])}` : ''}"><i style="height:${Math.round(v / mxC * 100)}%;opacity:${.35 + k * .1}" class="${k === 6 ? 'on' : ''}"></i><span>${mo(6 - k)}</span></div>`).join('')}</div></div>
   <div class="fx-kpi" data-act="go" data-r="sla" role="button" tabindex="0"><div class="fx-kh"><span>Average turnaround</span><i class="fx-ki">${ic('clock', 'sm')}</i></div><div class="fx-kv">7.8<small>days</small></div><div class="fx-kt ok">↓ <b>0.3</b> days from last week</div>
    <div class="fx-viz">${spark(tatW)}</div></div>
   <div class="fx-kpi fx-kpi-tiles"><div class="fx-kh"><span>On-time TAT</span><button class="fx-ki go" data-act="go" data-r="reports" aria-label="Open reports">${ic('arrow-up-right', 'sm')}</button></div><div class="fx-kv">93<small>%</small></div><div class="row between nowr fx-trow"><span class="fx-tag">Target 95%</span><button class="fx-dark" data-act="go" data-r="sla">SLA report</button></div>
    <div class="fx-tiles"><div class="fx-tile"><small>QC</small><b>91.6%</b><span>First-pass</span></div><div class="fx-tile hi"><small>Live</small><b>${inprog.length}</b><span>Active</span></div><div class="fx-tile"><small>Team</small><b>${USERS.filter(u => u.status === 'Active').length}</b><span>On shift</span></div></div></div>
  </div>

  <div class="fx-filters" id="fxFilters">${fxFilters()}</div>
  <section class="fx-panel" id="fxPanel">${fxPanel()}</section>

  <section class="fx-card fx-flow">
   <div class="fx-ch"><div><h2>Where every case is right now</h2><p>${tot} cases across ${stages.length} stages · select a stage to open its queue</p></div><span class="fx-live"><i></i>Live · synced ${fmtT(TODAY)}</span></div>
   <div class="fx-dist" aria-hidden="true">${stages.map(([l, n], k) => `<i style="flex:${Math.max(n, .5)};background:${pcol[k]}" data-tt="${l}|${n} cases · ${Math.round(n / tot * 100)}%"></i>`).join('')}</div>
   <div class="fx-steps">${(() => { const mx = Math.max(...stages.map(x => x[1])), mi = stages.findIndex(x => x[1] === mx); return stages.map(([l, n, w, g], k) => `<button class="fx-step ${k === mi ? 'on' : ''}" data-act="go" data-r="${g}"><span class="fx-sn" style="--c:${pcol[k]}">${k + 1}</span><b>${n}</b><span class="fx-stl">${l}</span><small>${w}</small><em>${Math.round(n / tot * 100)}% of cases</em></button>`).join(''); })()}</div>
  </section>
  <section class="fx-card fx-qwrap">
   <div class="fx-ch"><div><h2>What needs you next</h2><p>Queues assigned to ${r.name} · biggest first</p></div></div>
   <div class="fx-queues">${(() => { const q = [...myQ].sort((a, b) => b[1] - a[1]); return q.map(([l, n, i, g], k) => `<button class="fx-qc ${k === 0 ? 'hi' : ''}" data-act="go" data-r="${g}"><span class="fx-qtop"><span class="fx-qi">${ic(i)}</span><span class="fx-qgo">${ic('arrow-up-right', 'sm')}</span></span><b>${n}</b><span class="fx-ql">${l}</span><small>${k === 0 ? 'Start here' : 'Open queue'}</small></button>`).join(''); })()}</div>
  </section>
  ${fxInvoices()}
  <div class="dlow">
    ${card('Intake vs completion', `<div class="fig"><canvas id="chFlow"></canvas></div>`, { sub: 'Cases created and closed per day · last 14 days', act: `<div class="legend"><span><i style="background:var(--accent)"></i>Created</span><span><i style="background:var(--ok-fill)"></i>Closed</span><span><i style="background:var(--bad-fill)"></i>Breached</span></div>` })}
    ${card('SLA status', `${slaRows.map(([l, n, col]) => `<div class="slarow"><i style="background:${col}"></i><span class="small">${l}</span><b>${n}</b><div class="bar"><i style="width:${Math.round(n / Math.max(1, act.length) * 100)}%;background:${col}"></i></div></div>`).join('')}<hr class="divider" style="margin:12px 0"><div class="row between"><span class="small faint">Open escalations</span><span class="row tight">${[['L1', 11], ['L2', 6], ['L3', 3], ['L4', 1]].map(([l, n]) => `<span class="tag">${l} · ${n}</span>`).join('')}</span></div>`, { sub: `${act.length} active cases by TAT consumed`, foot: btn('Open SLA & escalations', { c: 'sm', act: 'go', data: 'data-r="sla"', ic: 'arrow-right' }) })}
  </div>
  ${lead ? `<div class="dlow3">
    ${(() => { const team = USERS.filter(u => u.cap && u.status !== 'Inactive 46d').slice(0, 8).map(u => ({ ...u, p: Math.round(u.load / u.cap * 100) }));
      const st = u => u.status === 'On Leave' ? ['On leave', 'pause'] : u.p >= 95 ? ['Overloaded', 'bad'] : u.p >= 80 ? ['Busy', 'warn'] : ['Available', 'ok'];
      const avg = Math.round(team.reduce((a, u) => a + u.p, 0) / (team.length || 1));
      return `<section class="fx-card fx-team"><div class="fx-ch"><div><h2>Team workload</h2><p>Open items vs capacity</p></div><button class="btn sm" data-act="go" data-r="allocation">${ic('git-branch-plus', 'sm')}Rebalance</button></div>
      <div class="fx-tstats"><div><small>Avg utilisation</small><b>${avg}%</b></div><div><small>Near capacity</small><b class="warn">${team.filter(u => u.p >= 80 && u.status !== 'On Leave').length}</b></div><div><small>Available</small><b class="ok">${team.filter(u => st(u)[1] === 'ok').length}</b></div><div><small>On leave</small><b>${team.filter(u => u.status === 'On Leave').length}</b></div></div>
      <div class="fx-wls">${team.map(u => { const [lb, t] = st(u); return `<div class="fx-wl">${av(u.name)}<div class="fx-wn"><b>${esc(u.name)}</b><small>${esc(u.role)}</small></div><div class="fx-wb"><div class="fx-wbar ${t}"><i style="width:${Math.min(100, u.p)}%"></i></div><small>${u.load} of ${u.cap} items</small></div><span class="fx-wp">${u.p}%</span><span class="fx-st ${t}">${lb}</span></div>`; }).join('')}</div></section>`; })()}
    ${activity}
  </div>` : `<div class="mt-g">${activity}</div>`}`;
};
/* ===== dashboard: attention panel (list + detail) ===== */
S.fx = { client: '', reason: '', q: '', tab: 'all', sel: null, from: null, to: null };
const fxWhy = x => {
  const paused = x.group === 'Waiting on client';
  return x.status === 'Verified – Discrepancy' || x.status === 'Negative' ? ['Adverse', 'bad', 0]
    : x.group !== 'Terminal' && !paused && x.pct >= 100 ? ['TAT breached', 'bad', 1]
    : x.status === 'QC Rejected' ? ['QC rejected', 'bad', 2]
    : x.status === 'Insufficient' ? ['Insufficient', 'pause', 3]
    : x.group !== 'Terminal' && !paused && x.pct >= 90 ? ['At risk · L2', 'warn', 4]
    : x.status === 'Resubmission Required' ? ['Resubmission', 'warn', 5]
    : x.status === 'Clarification Required' ? ['Clarification', 'warn', 6]
    : x.group !== 'Terminal' && !paused && x.pct >= 70 ? ['At risk · L1', 'warn', 7] : null;
};
const fxAll = () => scoped().filter(fxWhy).map(x => { const w = fxWhy(x); return { ...x, why: w[0], whyT: w[1], whyK: w[2] }; }).sort((a, b) => a.whyK - b.whyK || b.pct - a.pct);
const fxList = () => { const f = S.fx; const q = f.q.trim().toLowerCase(); return fxAll().filter(x => (!f.client || x.client === f.client) && (!f.reason || x.why === f.reason) && (!q || x.id.toLowerCase().includes(q) || x.name.toLowerCase().includes(q))
  && (f.tab === 'all' || (f.tab === 'bad' && x.whyT === 'bad') || (f.tab === 'warn' && x.whyT === 'warn'))); };
/* ---------- dashboard filters: custom dropdowns + month-range picker (replace native select / month inputs) ---------- */
const FX_DD = {};
const fxDD = (k, icon, label, opts) => { FX_DD[k] = { label, opts }; const cur = S.fx[k], hit = opts.find(o => o[0] === cur); return `<button type="button" class="fx-sel fx-dd ${cur ? 'on' : ''}" data-act="fxDD" data-k="${k}" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(label.replace('All ', ''))}: ${esc(hit ? hit[1] : label)}">${ic(icon, 'sm')}<span class="fx-ddv">${esc(hit ? hit[1] : label)}</span>${ic('chevron-down', 'sm')}</button>`; };
const fxYM = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const fxMon = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1); };
const fxRange = () => { const cur = fxYM(TODAY); return [S.fx.from || cur, S.fx.to || S.fx.from || cur]; };
const fxRangeOn = () => !!S.fx.from && !(S.fx.from === fxYM(TODAY) && (S.fx.to || S.fx.from) === fxYM(TODAY));
const fxRangeLabel = () => { const [a, b] = fxRange(), A = fxMon(a), B = fxMon(b), m = d => d.toLocaleDateString('en-GB', { month: 'short' });
  if (a === b) return `${m(A)} ${A.getFullYear()}`;
  return A.getFullYear() === B.getFullYear() ? `${m(A)} – ${m(B)} ${B.getFullYear()}` : `${m(A)} ${A.getFullYear()} – ${m(B)} ${B.getFullYear()}`; };
const DD = { el: null, anchor: null };
function ddClose(focus) { if (DD.el) { DD.el.remove(); DD.el = null; } if (DD.anchor) { DD.anchor.setAttribute('aria-expanded', 'false'); DD.anchor.classList.remove('open'); if (focus) DD.anchor.focus(); DD.anchor = null; } }
function ddOpen(anchor, html, cls = '') {
  const same = DD.anchor === anchor; ddClose(); if (same) return null;
  const p = document.createElement('div'); p.className = `dd-pop ${cls}`; p.innerHTML = html; document.body.appendChild(p);
  DD.el = p; DD.anchor = anchor; anchor.setAttribute('aria-expanded', 'true'); anchor.classList.add('open');
  const r = anchor.getBoundingClientRect(), cal = cls.includes('cal');
  if (!cal) p.style.minWidth = r.width + 'px';
  const w = p.offsetWidth, h = p.offsetHeight;
  let left = Math.min(r.left, innerWidth - w - 10), top = r.bottom + 6;
  if (top + h > innerHeight - 10 && r.top - h - 6 > 10) { top = r.top - h - 6; p.classList.add('up'); }
  p.style.left = Math.max(10, left) + 'px'; p.style.top = top + 'px';
  return p;
}
addEventListener('mousedown', e => { if (DD.el && !DD.el.contains(e.target) && !DD.anchor.contains(e.target)) ddClose(); }, true);
addEventListener('scroll', e => { if (DD.el && !DD.el.contains(e.target)) ddClose(); }, true);
addEventListener('resize', () => ddClose());
addEventListener('sq:route', () => ddClose());
const ddList = (k, q = '') => { const d = FX_DD[k], cur = S.fx[k], ql = q.toLowerCase(), opts = [['', d.label], ...d.opts].filter(o => !ql || o[1].toLowerCase().includes(ql));
  return opts.length ? opts.map(([v, l]) => `<button type="button" role="option" class="dd-o ${cur === v ? 'on' : ''}" aria-selected="${cur === v}" data-act="fxPick" data-k="${k}" data-v="${esc(v)}"><span>${esc(l)}</span>${cur === v ? ic('check', 'sm') : ''}</button>`).join('') : '<div class="dd-none">No matches</div>'; };
ACT.fxDD = el => {
  const k = el.dataset.k, d = FX_DD[k], search = d.opts.length > 6;
  const p = ddOpen(el, `${search ? `<div class="dd-q">${ic('search', 'sm')}<input type="text" placeholder="Search ${esc(d.label.replace('All ', ''))}" aria-label="Search options"></div>` : ''}<div class="dd-l" role="listbox" aria-label="${esc(d.label)}">${ddList(k)}</div>`);
  if (!p) return;
  const q = p.querySelector('.dd-q input'), list = p.querySelector('.dd-l');
  if (q) { q.addEventListener('input', () => { list.innerHTML = ddList(k, q.value); }); q.focus(); }
  else (p.querySelector('.dd-o.on') || p.querySelector('.dd-o')).focus();
  p.addEventListener('keydown', e => {
    e.stopPropagation();
    const items = [...p.querySelectorAll('.dd-o')], i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0])?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (i <= 0 ? (q || items[items.length - 1]) : items[i - 1])?.focus(); }
    else if (e.key === 'Enter' && document.activeElement === q) { e.preventDefault(); items[0]?.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); ddClose(true); }
    else if (e.key === 'Tab') ddClose();
  });
};
ACT.fxPick = el => { const k = el.dataset.k, v = el.dataset.v; ddClose(); fxSet(k, v); $(`#fxFilters [data-act="fxDD"][data-k="${k}"]`)?.focus(); };
/* month range calendar */
const CAL = { y: TODAY.getFullYear(), a: null };
function calHTML() {
  const [from, to] = CAL.a ? [CAL.a, CAL.a] : fxRange(), max = fxYM(TODAY), y = CAL.y;
  const months = [...Array(12)].map((_, m) => { const ym = `${y}-${String(m + 1).padStart(2, '0')}`, fut = ym > max, edge = ym === from || ym === to, inR = ym > from && ym < to;
    return `<button type="button" class="cal-m ${edge ? 'edge' : ''} ${inR ? 'in' : ''} ${ym === max ? 'now' : ''}" data-act="calPick" data-v="${ym}" ${fut ? 'disabled' : ''} aria-pressed="${edge || inR}">${new Date(y, m, 1).toLocaleDateString('en-GB', { month: 'short' })}</button>`; }).join('');
  const pre = [['This month', 0], ['Last 3 months', 2], ['Last 6 months', 5], ['This year', 'y']];
  return `<div class="cal-pre">${pre.map(([l, n]) => `<button type="button" class="cal-p" data-act="calPreset" data-n="${n}">${l}</button>`).join('')}</div>
  <div class="cal-h"><button type="button" class="ibtn" data-act="calYear" data-d="-1" aria-label="Previous year">${ic('chevron-left', 'sm')}</button><b>${y}</b><button type="button" class="ibtn" data-act="calYear" data-d="1" aria-label="Next year" ${y >= TODAY.getFullYear() ? 'disabled' : ''}>${ic('chevron-right', 'sm')}</button></div>
  <div class="cal-g">${months}</div>
  <div class="cal-f"><span class="faint small">${CAL.a ? 'Now pick the end month' : 'Pick a start month, then an end month'}</span></div>`;
}
const calPaint = () => { if (DD.el) DD.el.innerHTML = calHTML(); };
const calApply = (a, b) => { if (a > b) [a, b] = [b, a]; S.fx.from = a; S.fx.to = b; CAL.a = null; ddClose(); fxSet('range', `${a}:${b}`); $('#fxFilters [data-act="fxCal"]')?.focus(); };
ACT.fxCal = el => { CAL.a = null; CAL.y = fxMon(fxRange()[1]).getFullYear(); const p = ddOpen(el, calHTML(), 'cal'); if (!p) return; (p.querySelector('.cal-m.edge') || p.querySelector('.cal-m:not([disabled])')).focus(); p.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); ddClose(true); } }); };
ACT.calYear = el => { CAL.y += +el.dataset.d; calPaint(); };
ACT.calPick = el => { const v = el.dataset.v; if (!CAL.a) { CAL.a = v; calPaint(); DD.el.querySelector(`[data-v="${v}"]`)?.focus(); } else calApply(CAL.a, v); };
ACT.calPreset = el => { const n = el.dataset.n, end = fxYM(TODAY); if (n === 'y') return calApply(`${TODAY.getFullYear()}-01`, end); const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - +n, 1); calApply(fxYM(d), end); };
const fxFilters = () => { const f = S.fx; const n = [f.client, f.reason, f.q, fxRangeOn()].filter(Boolean).length; const all = fxAll();
  const cls = [...new Set(all.map(x => x.client))].sort(); const rs = [...new Set(all.map(x => x.why))];
  return `<span class="fx-fl">Active filters <b>${n}</b></span>
  ${fxDD('client', 'users', 'All clients', cls.map(c => [c, (CLIENTS.find(k => k.code === c) || {}).name || c]))}
  ${fxDD('reason', 'filter', 'All reasons', rs.map(c => [c, c]))}
  <button type="button" class="fx-sel fx-dd ${fxRangeOn() ? 'on' : ''}" data-act="fxCal" aria-haspopup="dialog" aria-expanded="false" aria-label="Month range: ${fxRangeLabel()}">${ic('calendar', 'sm')}<span class="fx-ddv">${fxRangeLabel()}</span>${ic('chevron-down', 'sm')}</button>
  <label class="fx-sel fx-q"><input type="search" placeholder="Enter candidate ID or name" value="${esc(f.q)}" oninput="fxSet('q',this.value,true)" aria-label="Search candidate">${ic('search', 'sm')}</label>
  ${n ? `<button class="btn sm ghost" onclick="fxClear()">Clear</button>` : ''}`; };
const fxDue = x => { const d = Math.round((x.due - TODAY) / 864e5); return d < 0 ? `${-d} day${d === -1 ? '' : 's'} overdue` : d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`; };
const FX_CAT_IC = { Employment: 'briefcase', Education: 'graduation-cap', Address: 'map-pin', Identity: 'id-card', Criminal: 'scale' };
const fxPanel = () => {
  const all = fxAll(), list = fxList(), f = S.fx;
  if (!list.find(x => x.id === f.sel)) f.sel = list[0] ? list[0].id : null;
  const c = list.find(x => x.id === f.sel);
  const nB = all.filter(x => x.whyT === 'bad').length, nW = all.filter(x => x.whyT === 'warn').length;
  const tabs = `<div class="fx-tabs" role="tablist">${[['all', 'All open', all.length], ['warn', 'At risk', nW], ['bad', 'Critical', nB]].map(([k, l, n]) => `<button role="tab" aria-selected="${f.tab === k}" class="${f.tab === k ? 'on' : ''}" onclick="fxSet('tab','${k}')">${l}<span>${n}</span></button>`).join('')}</div>`;
  const items = list.length ? list.map(x => `<button class="fx-it ${x.id === f.sel ? 'on' : ''}" onclick="fxSet('sel','${x.id}')">${av(x.name, 'sm')}<span class="fx-itn"><b>${esc(x.name)}</b><small># ${x.id} · ${fxDue(x)}</small></span><span class="fx-chip ${x.whyT}">${x.why}</span><span class="fx-pct">${x.pct}%</span></button>`).join('')
    : `<div class="fx-none">No cases match these filters.</div>`;
  let det = `<div class="fx-det fx-det-empty"><p>Select a case to see its details.</p></div>`;
  if (c) {
    const cl = CLIENTS.find(k => k.code === c.client) || { name: c.client, industry: '' };
    const shown = c.checks;
    det = `<div class="fx-det">
     <div class="fx-dtop">
      <div class="fx-cand">${av(c.name, 'lg')}<div><small>Candidate</small><h2>${esc(c.name)}</h2><div class="fx-cmeta"><span># ${c.id}</span><span class="fx-chip ${c.whyT}">${c.why}</span></div></div></div>
      <div class="fx-dmeta"><div><small>Client</small><b>${esc(cl.name)}</b><span>SPOC · ${esc(cl.spoc || '—')}</span></div><div><small>Package · status</small><b>${esc(pkgL(c))}</b><span>${esc(c.status)}</span></div></div>
     </div>
     <div class="fx-checks" role="list" aria-label="All ${shown.length} checks">${shown.map(k => `<button class="fx-ck ${stBy(k.status).g === 'Terminal' ? 'done' : ''}" role="listitem" data-act="openCand" data-id="${c.id}"><span class="fx-cki">${ic(FX_CAT_IC[k.cat] || 'shield-check', 'sm')}</span><i class="fx-cka">${ic('arrow-up-right', 'sm')}</i><b>${k.pct}%<small> TAT</small></b><span>${esc(k.label)}</span><em>${esc(k.status)}</em></button>`).join('')}</div>
     <div class="fx-dfoot"><div><small>TAT used</small><b>${c.pct}%</b></div><div><small>Checks done</small><b>${c.done} / ${c.total}</b></div><div><small>Due date</small><b>${fmtD(c.due)}</b></div><div class="fx-own"><small>Case owner</small><span class="row nowr tight">${av(c.group === 'Documents' ? c.de : c.exec, 'sm')}<b>${esc(c.group === 'Documents' ? c.de : c.exec)}</b></span></div>
      <div class="row nowr fx-dact"><button class="fx-glass" onclick="fxCopy('${c.id}')">${ic('copy', 'sm')}Copy link</button><button class="fx-glass" onclick="toast('Follow-up scheduled for tomorrow')">${ic('calendar', 'sm')}Follow-up</button><button class="btn fx-white" data-act="openCand" data-id="${c.id}">Open case</button></div></div>
    </div>`;
  }
  return `${tabs}<div class="fx-pbody"><div class="fx-lst"><div class="row between nowr fx-lh"><h3>Cases requiring attention</h3><div class="row nowr tight"><button class="fx-round" title="Export list" data-act="texportDash">${ic('file-text', 'sm')}</button><button class="fx-round" title="All candidates" data-act="go" data-r="candidates">${ic('ellipsis-vertical', 'sm')}</button></div></div><div class="fx-items">${items}</div></div>${det}</div>`;
};
window.fxSet = (k, v, keepFocus) => { S.fx[k] = v; const p = $('#fxPanel'); if (p) p.innerHTML = fxPanel(); if (!keepFocus) { const fl = $('#fxFilters'); if (fl && k !== 'sel' && k !== 'tab') fl.innerHTML = fxFilters(); } else { const b = $('#fxFilters .fx-fl b'); if (b) b.textContent = [S.fx.client, S.fx.reason, S.fx.q, fxRangeOn()].filter(Boolean).length; } };
window.fxCopy = id => { const u = `${location.origin}${location.pathname}#candidate?id=${id}`; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast(`Link to ${id} copied`), () => toast(`Case link: ${u}`, 'info')); };
window.fxClear = () => { S.fx.client = ''; S.fx.reason = ''; S.fx.q = ''; S.fx.from = S.fx.to = null; $('#fxFilters').innerHTML = fxFilters(); $('#fxPanel').innerHTML = fxPanel(); };
SEG_HANDLERS.range = v => { toast(`Dashboard range set to ${v}`, 'info'); refreshCharts(); };
ACT.texportDash = () => toast('Dashboard snapshot exported as PDF (scheduled email available in MIS)');
ACT.dashGroup = el => { S.tab.cgrp = el.dataset.v; go('candidates'); };
ACT.dashAttn = () => { const t = $('#fxPanel'); if (t) t.scrollIntoView({ behavior: PREF.motion === 'off' ? 'auto' : 'smooth', block: 'start' }); };
/* Intake vs completion: progressive left-to-right line draw.
   Each point waits for the one before it; datasets start 180ms apart (Created -> Closed -> Breached).
   Replayed by dashAnimate when the card scrolls into view, and on every data refresh (range change). */
const FLOW_STEP = 55, FLOW_GAP = 180;
const flowDrawAnim = () => {
  if (!dashMotionOK()) return { animation: false };
  const delay = c => c.type === 'data' && c.mode !== 'active' ? c.dataIndex * FLOW_STEP + c.datasetIndex * FLOW_GAP : 0;
  const prevY = c => c.index === 0 ? c.chart.scales.y.getPixelForValue(0) : c.chart.getDatasetMeta(c.datasetIndex).data[c.index - 1].getProps(['y'], true).y;
  return { animations: {
    x: { type: 'number', easing: 'linear', duration: FLOW_STEP, from: NaN, delay },
    y: { type: 'number', easing: 'linear', duration: FLOW_STEP, from: prevY, delay },
    radius: { duration: 350, easing: 'easeOutBack', from: 0, delay: c => c.type === 'data' && c.mode !== 'active' ? days14.length * FLOW_STEP + c.datasetIndex * FLOW_GAP : 0 }
  } };
};
function flowReplay() { const ch = CH.chFlow; if (!ch || !dashMotionOK()) return; ch.reset(); ch.update(); }
const dashCharts = () => {
  // end-of-line marker: only the latest day gets a dot, so "today" reads at a glance
  const endDot = col => ({ pointRadius: c => c.dataIndex === days14.length - 1 ? 3.5 : 0, pointBackgroundColor: col, pointBorderColor: cssv('--surface') || '#fff', pointBorderWidth: 2, pointHoverRadius: 5 });
  chart('chFlow', () => ({ type: 'line', data: { labels: days14, datasets: [{ label: 'Created', data: series(14, 5), borderColor: cssv('--sq-blue-800'), backgroundColor: gfill(cssv('--sq-blue-800'), .22), fill: true, tension: .4, borderWidth: 2.5, ...endDot(cssv('--sq-blue-800')) }, { label: 'Closed', data: series(11, 4), borderColor: cssv('--sq-orange-500'), tension: .35, borderWidth: 2, ...endDot(cssv('--sq-orange-500')) }, { label: 'Breached', data: series(1.5, 1.5), borderColor: cssv('--sq-red-500'), borderDash: [4, 4], tension: .35, borderWidth: 1.5, ...endDot(cssv('--sq-red-500')) }] }, options: { plugins: { legend: { display: false } }, scales: axes(), interaction: { mode: 'index', intersect: false }, ...flowDrawAnim() } }));
};
/* ===== dashboard · entrance animations =====
   Each section animates when it scrolls into view: numbers count up, bars grow,
   the turnaround line draws itself, cards rise in with a short stagger.
   Skipped entirely when motion is off (Settings) or the OS asks for reduced motion. */
const dashMotionOK = () => PREF.motion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(el, dur = 900) {
  const tn = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.nodeValue)); if (!tn || tn._counted) return;
  const m = tn.nodeValue.match(/^(\D*?)([\d,]*\.?\d+)([\s\S]*)$/); if (!m) return;
  tn._counted = true;
  const raw = m[2].replace(/,/g, ''), to = parseFloat(raw), dec = (raw.split('.')[1] || '').length, comma = m[2].includes(',');
  const fmt = v => { const s = comma ? v.toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec); return m[1] + s + m[3]; };
  const t0 = performance.now();
  const step = now => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); tn.nodeValue = fmt(p < 1 ? to * e : to); if (p < 1) requestAnimationFrame(step); };
  tn.nodeValue = fmt(0); requestAnimationFrame(step);
}
const DASH_SECTIONS = '.fx-kpis,.fx-flow,.fx-qwrap,.fx-inv,.dlow>.card,.fx-team,.dlow3>.card';
const DASH_COUNTS = '.fx-kv,.fx-sl b,.fx-tile b,.fx-step>b,.fx-qc>b,.slarow>b,.fx-tstats b,.fx-wp,.inv-total b,.inv-big b,.inv-kpis b,.inv-leg b';
function dashAnimate() {
  if (!$('.fx-kpis') || !dashMotionOK()) return;
  // stagger index for repeated items
  ['.fx-kpi', '.legend>span', '.fx-bars>div', '.fx-sbar>i', '.fx-dist>i', '.fx-step', '.fx-qc', '.fx-tile', '.slarow', '.fx-wl', '.fx-spark .fx-pt'].forEach(sel => {
    const seen = new Map();
    $$(sel).forEach(el => { const k = seen.get(el.parentNode) || 0; el.style.setProperty('--i', k); seen.set(el.parentNode, k + 1); });
  });
  const play = sec => { sec.classList.add('fx-in'); $$(DASH_COUNTS, sec).forEach(el => countUp(el)); if (sec.querySelector('#chFlow')) flowReplay(); };
  const secs = $$(DASH_SECTIONS); secs.forEach(s => s.classList.add('fx-wait'));
  if (!('IntersectionObserver' in window)) { secs.forEach(play); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { play(e.target); io.unobserve(e.target); } }), { threshold: .15 });
  secs.forEach(s => io.observe(s));
}
/* ===== chart hover tooltip: any element with data-tt="Title|line|line" ===== */
(() => {
  let tip = null, cur = null;
  const show = el => {
    if (!tip) { tip = document.createElement('div'); tip.className = 'tt-pop'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
    const [h, ...rest] = el.dataset.tt.split('|');
    tip.innerHTML = `<b>${esc(h)}</b>${rest.map(x => `<span>${esc(x)}</span>`).join('')}`;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, ht = tip.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.top - ht - 10, below = false;
    if (y < 8) { y = r.bottom + 10; below = true; }
    x = Math.max(8, Math.min(innerWidth - w - 8, x));
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    tip.style.setProperty('--ax', `${Math.max(12, Math.min(w - 12, r.left + r.width / 2 - x))}px`);
    tip.classList.toggle('below', below); tip.classList.add('on');
  };
  const hide = () => { if (tip) tip.classList.remove('on'); cur = null; };
  document.addEventListener('pointerover', e => { const el = e.target.closest && e.target.closest('[data-tt]'); if (el === cur) return; cur = el; el ? show(el) : hide(); });
  document.addEventListener('scroll', hide, true);
  addEventListener('resize', hide);
})();
const _dash = VIEWS.dashboard; VIEWS.dashboard = () => { const h = _dash(); dashCharts(); AFTER.push(dashAnimate); return h; };

/* pass-through fee requests [candidate, check, payee, amount, evidence, invoice] — Billing + email templates */
const PASS_THRU = [['Bhavana Subramanian', 'Education – UG', 'Anna University (CoE)', 1200, 'Fee receipt', 'Pending'], ['Deepika Nair', 'Education – PG', 'University of Madras', 1500, 'Fee receipt + courier', 'Pending'], ['Murugan S', 'Address – physical', 'TrueAddress Field Services', 380, 'Visit report', 'INV/26-27/0417'], ['Nurse – Rincy', 'Drug test', 'MedLab Partners', 750, 'Lab invoice', 'INV/26-27/0416']];

/* ---------- INTAKE ---------- */
S.mail = 'M1'; S.mailF = 'All';
const INTAKE_SRC = [
  ['f1', 'Client email', 'mail', 31, 'Zoho Mail · 4 mailboxes', 7],
  ['f2', 'Details only', 'send', 12, 'Upload links sent', 12],
  ['f3', 'Portal & Excel', 'file-spreadsheet', 18, '2 files with row errors', 3],
  ['f4', 'Internal entry', 'user-plus', 5, 'Signed 7-day OTP links', 0],
];
const INTAKE_TRI = [['unmapped', 'Unmapped inbox', 'at-sign', 1, 'Sender not matched', 'warn'], ['exceptions', 'Exception queue', 'triangle-alert', 4, 'Blocked from creation', 'bad']];
const confTone = v => v >= .9 ? 'var(--ok-fill)' : v >= .7 ? 'var(--warn-fill)' : 'var(--bad-fill)';
const confBar = v => `<span class="conf" style="--w:${v * 100}%;--c:${confTone(v)}"><i></i>${v.toFixed(2)}</span>`;
const mailTone = st => st === 'Unmapped' ? 'bad' : st === 'Needs validation' ? 'warn' : st === 'Created' ? 'ok' : 'info';
Object.assign(ICONS, {
  'archive': '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  'reply': '<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  'forward': '<polyline points="15 17 20 12 15 7"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>',
  'image': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'mail-open': '<path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6Z"/><path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10"/>',
});
S.mailQ = '';
S.dupe = S.dupe || 'D-118';
const mbUnread = e => ['Staged', 'Needs validation', 'Unmapped'].includes(e.state);
const mbSender = e => { const cl = e.client ? clientBy(e.client) : null; return cl ? cl.name : e.from; };
const mbFiltered = () => { const q = S.mailQ.trim().toLowerCase(); return EMAILS.filter(e => (S.mailF === 'All' || e.state === S.mailF || (S.mailF === 'Staged' && e.state === 'Thread linked')) && (!q || e.subj.toLowerCase().includes(q) || e.from.toLowerCase().includes(q) || mbSender(e).toLowerCase().includes(q))); };
const mbList = () => { const list = mbFiltered(); const m = EMAILS.find(x => x.id === S.mail) || EMAILS[0];
  return list.length ? list.map(e => `<button class="mb-mi ${e.id === m.id ? 'on' : ''} ${mbUnread(e) ? 'unread' : ''}" data-act="selMail" data-id="${e.id}">
    <span class="mb-av ${e.client ? '' : 'unk'}">${e.client || '?'}</span>
    <span class="mb-mt"><span class="mb-r1"><b>${esc(mbSender(e))}</b><time>${e.time}</time></span><span class="mb-subj">${esc(e.subj)}</span>
     <span class="mb-tags"><span class="mb-st ${mailTone(e.state)}">${e.state}</span><span class="mb-tg">${ic('paperclip', 'sm')}${e.att}</span></span></span></button>`).join('')
    : `<div class="mb-none">${ic('inbox', 'lg')}<b>No emails</b></div>`; };
window.mbSearch = v => { S.mailQ = v; const l = $('#mbList'); if (l) l.innerHTML = mbList(); };
const dupReview = () => DUPES.filter(x => typeof x.score === 'number');
S.mbW = +(SQ_STORE.getItem('sq.mbw') || 340); S.mbWide = false;
const mbClamp = w => Math.max(260, Math.min(640, w));
window.mbDrag = e => {
  const sh = e.currentTarget.closest('.mb-shell'); const rail = sh.querySelector('.mb-rail'); const x0 = sh.getBoundingClientRect().left + rail.offsetWidth;
  const el = e.currentTarget; el.setPointerCapture(e.pointerId); sh.classList.add('dragging'); S.mbWide = false; sh.classList.remove('listwide');
  const mv = ev => { S.mbW = Math.round(mbClamp(ev.clientX - x0)); sh.style.setProperty('--mbw', S.mbW + 'px'); };
  const up = () => { sh.classList.remove('dragging'); SQ_STORE.setItem('sq.mbw', S.mbW); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
};
window.mbReset = () => { S.mbW = 340; S.mbWide = false; SQ_STORE.setItem('sq.mbw', 340); rerender(); };
window.mbToggle = () => { S.mbWide = !S.mbWide; rerender(); };
VIEWS.intake = () => {
  if (['f3', 'f4'].includes(S.tab.intake)) S.tab.intake = 'f1'; // Portal & Excel / Internal entry removed from the Inbox
  const t = S.tab.intake || 'f1';
  const unread = EMAILS.filter(mbUnread).length;
  const folders = [['f1', 'Client email', 'inbox', unread], ['sent', 'Sent', 'send', 0], ['activity', 'Case activity', 'bell', ntUnread()], ['f2', 'Details only', 'upload', f2Rows().length]];
  const review = [['dupes', 'Duplicates', 'copy', dupReview().length, 'warn'], ['unmapped', 'Unmapped', 'at-sign', 1, 'bad'], ['exceptions', 'Exceptions', 'triangle-alert', 4, 'warn']];
  const fbtn = ([k, l, i, n, tone]) => `<button class="mb-f ${t === k ? 'on' : ''}" data-act="tab" data-tab="${k}" aria-pressed="${t === k}" aria-label="${l}${n ? ` (${n})` : ''}" data-tip="${l}">${ic(i)}<span>${l}</span>${n ? `<em class="${tone || ''}">${n}</em>` : ''}</button>`;
  AFTER.push(mbRailFocus);
  const body = (t === 'f1' ? intakeF1() : t === 'dupes' ? intakeDupes() : t === 'f2' ? intakeF2() : t === 'sent' ? (typeof emSentView === 'function' ? emSentView() : '') : t === 'activity' ? ntMailView() : t === 'f3' ? intakeF3() : t === 'f4' ? intakeF4() : `<div class="mb-wide">${{ unmapped: intakeUnmapped, exceptions: intakeExc }[t]()}</div>`).replace(/<div class="mb-tool">/g, `<div class="mb-tool"><button class="mb-back" data-act="mbBack" aria-label="Back to list">${ic('arrow-left', 'sm')}<span>Back</span></button>`);
  return `<div class="fx-head">${phIntro()}<h1>${phTitle('Inbox')}</h1><p>${NAV_DESC[(phNav() || {}).id] || 'All incoming verification requests in one inbox.'}</p></div>
   <div class="row nowr">${btn('Compose', { ic: 'pencil', act: 'emCompose', c: 'fx-ghostbtn' })}</div></div>
  <div class="mb-shell ${['f1', 'sent', 'activity', 'dupes', 'f2', 'f3', 'f4'].includes(t) ? '' : 'wide'} ${S.mbWide ? 'listwide' : ''} ${S.mbM ? 'm-read' : 'm-list'}" style="--mbw:${S.mbW}px">
   <aside class="mb-rail" data-tabs="intake">
    <div class="mb-g">${folders.map(fbtn).join('')}</div>
    <div class="mb-g">${review.map(fbtn).join('')}</div>
    <div class="mb-sync" data-tip="Synced 2 min ago" title="4 mailboxes connected · synced 2 min ago"><i></i></div>
   </aside>
   ${body}
   ${['f1', 'sent', 'activity', 'dupes', 'f2', 'f3', 'f4'].includes(t) ? `<div class="mb-split" onpointerdown="mbDrag(event)" ondblclick="mbReset()" title="Drag to resize · double-click to reset"><button class="mb-xp" onpointerdown="event.stopPropagation()" onclick="mbToggle()" aria-label="${S.mbWide ? 'Collapse list' : 'Expand list'}" title="${S.mbWide ? 'Collapse list' : 'Expand list'}">${ic(S.mbWide ? 'chevron-left' : 'chevron-right', 'sm')}</button></div>` : ''}
  </div>`;
};
// on narrow screens the folder rail scrolls sideways: keep the selected folder fully in view
function mbRailFocus() {
  const r = $('.mb-rail'), on = r && r.querySelector('.mb-f.on');
  if (!on || r.scrollWidth <= r.clientWidth) return;
  const x = on.getBoundingClientRect().left - r.getBoundingClientRect().left + r.scrollLeft;
  r.scrollLeft = Math.max(0, x - (r.clientWidth - on.offsetWidth) / 2);
}
S.mbM = false;
TAB_HANDLERS.intake =() => { S.mbM = false; rerender(); };
ACT.mbBack = () => { S.mbM = false; rerender(); const sh = $('.mb-shell'); if (sh) sh.scrollIntoView({ block: 'start' }); };
function intakeF1() {
  const fl = ['All', 'Needs validation', 'Staged', 'Created', 'Unmapped'];
  const m = EMAILS.find(x => x.id === S.mail) || EMAILS[0];
  const att = [['Tracker_Dec_Joiners.xlsx', 'Client Excel template', .99], ['Aravind_Resume.pdf', 'Resume', .97], ['Aravind_Relieving_Wipro.pdf', 'Relieving letter', .95], ['Aravind_Payslips_Q3.pdf', 'Payslips (3)', .93], ['Bhavana_Degree.jpg', 'Degree certificate', .86], ['Bhavana_PAN.jpg', 'PAN card', .98], ['scan_0021.pdf', 'Unclassified', .41]].slice(0, Math.max(2, m.att));
  const st = [['Aravind Raman', 'aravind.r@mail.example', '+91 98410 22871', 'Standard', .97], ['Bhavana Subramanian', 'bhavana.s@mail.example', '+91 99401 55120', 'Standard', .88], ['Charan Iyer', 'charan.i@mail.example', '—', 'Premium', .74]].slice(0, Math.min(3, m.cands));
  const missing = st.filter(x => x[2] === '—').length;
  const cl = m.client ? clientBy(m.client) : null;
  const ft = n => { const x = n.split('.').pop().toLowerCase(); return x === 'xlsx' ? ['xls', 'file-spreadsheet'] : x === 'jpg' || x === 'png' ? ['img', 'image'] : ['pdf', 'file-text']; };
  return `<section class="mb-listcol">
    <div class="mb-lh"><div class="mb-search">${ic('search', 'sm')}<input type="search" placeholder="Search" value="${esc(S.mailQ)}" oninput="mbSearch(this.value)" aria-label="Search mail"></div>
     <div class="mb-filters">${fl.map(f => `<button class="${S.mailF === f ? 'on' : ''}" data-act="mailFilter" data-v="${f}">${f === 'Needs validation' ? 'To validate' : f}</button>`).join('')}</div></div>
    <div class="mb-list" id="mbList">${mbList()}</div>
   </section>
   <section class="mb-read">
    <div class="mb-tool"><div class="row nowr tight">${[['archive', 'Archive', 'toastAct', 'data-m="Email archived"'], ['reply', 'Reply', 'emReply', `data-id="${m.id}"`], ['forward', 'Forward', 'emForward', `data-id="${m.id}"`]].map(([i, l, a, d]) => `<button class="mb-ib" title="${l}" aria-label="${l}" data-act="${a}" ${d}>${ic(i, 'sm')}</button>`).join('')}</div>
     <span class="mb-st lg ${mailTone(m.state)}">${m.state}</span></div>
    <div class="mb-scroll">
     <h2 class="mb-h">${esc(m.subj)}</h2>
     <div class="mb-from"><span class="mb-av lg ${m.client ? '' : 'unk'}">${m.client || '?'}</span><div class="grow"><b>${esc(mbSender(m))}</b><span>${esc(m.from)}</span></div><time>${m.time}</time></div>
     ${cl ? '' : `<div class="mb-match bad">${ic('triangle-alert', 'sm')}<span>Unknown sender — map it to a client before creating candidates.</span></div>`}
     <p class="mb-body">${esc(m.snippet)}</p>
     <div class="mb-sec"><h3 class="mb-sh">Attachments <span>${att.length}</span></h3>
      <div class="mb-files">${att.map(([n, c, v]) => { const [k, i] = ft(n); return `<button class="mb-file ${v < .7 ? 'low' : ''}" data-act="docPreview" data-n="${esc(n)}" title="${esc(n)} · confidence ${v.toFixed(2)}"><span class="mb-ft ${k}">${ic(i, 'sm')}</span><span class="mb-fn"><b>${esc(n)}</b><small>${esc(c)}</small></span>${v < .7 ? `<span class="mb-low">${ic('triangle-alert', 'sm')}</span>` : ''}</button>`; }).join('')}</div></div>
     <div class="mb-sec"><h3 class="mb-sh">Candidates <span>${st.length}</span></h3>
      <div class="mb-cands">${st.map(x => `<div class="mb-cand">${av(x[0])}<div class="mb-cn"><b>${esc(x[0])}</b><small>${x[2] === '—' ? `<span class="ih-err">${ic('triangle-alert', 'sm')}Mobile missing</span>` : x[2]}</small></div>
        ${sel(['Standard', 'Premium', 'BFSI'], { v: x[3], c: 'sm' })}${x[0] === 'Bhavana Subramanian' ? tchip('Prior case', 'info') : tchip('New', 'ok')}</div>`).join('')}</div></div>
    </div>
    <div class="mb-foot">${missing ? `<span class="mb-hint warn">${ic('triangle-alert', 'sm')}${missing} missing mobile</span>` : '<span></span>'}
     <div class="row nowr tight">${m.client ? '' : btn('Map sender', { ic: 'link-2', act: 'mapSender' })}${btn('Acknowledge', { ic: 'send', act: 'ackMail' })}${btn(`Create ${st.length} candidate${st.length > 1 ? 's' : ''}`, { ic: 'check', c: 'primary', act: 'createFromMail' })}</div></div>
   </section>`;
}
/* ---- Possible duplicates: list + side-by-side review ---- */
Object.assign(ICONS, {
  'git-merge': '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
  'equal-approx': '<path d="M5 15a6.5 6.5 0 0 1 7 0 6.5 6.5 0 0 0 7 0"/><path d="M5 9a6.5 6.5 0 0 1 7 0 6.5 6.5 0 0 0 7 0"/>',
  'git-compare': '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M11 18H8a2 2 0 0 1-2-2V9"/>',
});
const DUP_RULE = { R1: 'Same PAN and date of birth for the same client', R2: 'Same mobile number or email for the same client', R3: 'Similar name with the same date of birth and family details', R4: 'Same person verified for a different client', R5: 'Candidate verified before — prior case on record' };
const dupNorm = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const dupSim = (x, y) => { // Levenshtein ratio 0..1
  x = dupNorm(x); y = dupNorm(y); if (!x || !y) return 0; if (x === y) return 1;
  const d = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= y.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (x[i - 1] === y[j - 1] ? 0 : 1)); prev = t; } }
  return 1 - d[y.length] / Math.max(x.length, y.length);
};
const DUP_F = [['name', 'Full name', 'user'], ['dob', 'Date of birth', 'calendar'], ['pan', 'PAN', 'id-card'], ['mobile', 'Mobile', 'phone'], ['father', "Father's name", 'users'], ['client', 'Client', 'building-2']];
const dupCmp = (d, k) => {
  const a = d.a[k], b = d.b[k], none = v => !v || v === '—' || v === '•••';
  if (none(a) || none(b)) return ['miss', 'Not available'];
  if (k === 'client') return a === b ? ['same', 'Same client'] : ['diff', 'Different'];
  if (dupNorm(a) === dupNorm(b)) return ['same', 'Exact match'];
  if (k === 'name' || k === 'father') { // initials: "Saranya K" ~ "Saranya Krishnan"
    const ta = String(a).toLowerCase().split(/[\s.]+/).filter(Boolean), tb = String(b).toLowerCase().split(/[\s.]+/).filter(Boolean);
    const [x, y] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
    if (x.length === y.length && x.every((t, i) => y[i].startsWith(t) || t.startsWith(y[i]))) return ['near', 'Similar · initials'];
  }
  const r = dupSim(a, b); return r >= .75 ? ['near', `Similar · ${Math.round(r * 100)}%`] : ['diff', 'Different'];
};
const dupTone = x => x.score === 100 ? 'bad' : 'warn';
const dupRing = (x, big) => `<span class="dp-ring ${dupTone(x)} ${big ? 'lg' : ''}" style="--p:${x.score}"><b>${x.score}</b>${big ? '<small>match</small>' : ''}</span>`;
function intakeDupes() {
  const list = dupReview();
  const d = list.find(x => x.id === S.dupe) || list[0];
  if (!d) return `<div class="mb-wide"><div class="dp-none">${empty('No possible duplicates', 'Incoming records that look like an existing candidate appear here for review.', 'copy')}</div></div>`;
  const rows = DUP_F.filter(([k]) => d.a[k] || d.b[k]).map(f => [...f, ...dupCmp(d, f[0])]);
  const hits = rows.filter(r => r[3] === 'same' || r[3] === 'near').length;
  const cl = k => esc((clientBy(k) || {}).name || k);
  const rec = (r, side, lbl, icn) => `<div class="dp-rec ${side}"><div class="dp-rec-h"><span class="dp-rec-k">${ic(icn, 'sm')}${lbl}</span><code>${esc(r.id || '—')}</code></div>
     <div class="dp-rec-p">${av(r.name)}<span><b>${esc(r.name)}</b><small>${cl(r.client)}</small></span></div></div>`;
  const block = d.score === 100;
  const opts = [
    ['Linked to existing case', 'Link to existing', 'link-2', block ? 'Recommended — identifiers match exactly. Attach the incoming request to the existing case.' : 'Attach the incoming request to the existing case.', true],
    ['Merged', 'Merge records', 'git-merge', 'Combine both into one candidate record, keeping the verified data.', false],
    ['Confirmed distinct', 'Not a duplicate', 'user-x', 'These are different people — create the incoming candidate as new.', false],
  ];
  return `<section class="mb-listcol">
    <div class="mb-lh dp-lh"><b class="mb-lt">Possible duplicates</b><span class="dp-cnt">${list.length} to review</span></div>
    <div class="mb-list">${list.map(x => `<button class="mb-mi dp-mi ${x.id === d.id ? 'on' : ''}" data-act="selDupe" data-id="${x.id}">${dupRing(x)}<span class="mb-mt"><span class="mb-r1"><b>${esc(x.b.name)}</b><time>${x.id}</time></span><span class="mb-subj">${esc(x.rule.replace(/^R\d+\s*/, ''))} · ${cl(x.b.client)}</span><span class="mb-tags"><span class="mb-st ${dupTone(x)}">${x.score === 100 ? 'Blocked' : 'Review'}</span><span class="mb-tg">vs ${esc(x.a.name)}</span></span></span></button>`).join('')}</div>
   </section>
   <section class="mb-read dp-read">
    <div class="mb-scroll">
     <div class="dp-hero ${dupTone(d)}">
      ${dupRing(d, true)}
      <div class="dp-hero-t"><small>${esc(d.id)} · ${esc(d.rule.split(' ')[0])}</small><h2>${esc(d.rule.replace(/^R\d+\s*/, ''))}</h2><p>${esc(DUP_RULE[d.rule.split(' ')[0]] || d.action)}</p></div>
      <div class="dp-hero-s"><span class="mb-st lg ${dupTone(d)}">${block ? 'Blocked from creation' : 'Needs review'}</span><span class="dp-hits">${hits} of ${rows.length} fields match</span></div>
     </div>
     <div class="dp-pair">${rec(d.a, 'a', 'Existing record', 'archive')}<span class="dp-vs">${ic('git-compare', 'sm')}</span>${rec(d.b, 'b', 'Incoming', 'inbox')}</div>
     <div class="dp-cmp" role="table" aria-label="Field comparison">
      <div class="dp-r h" role="row"><span role="columnheader">Field</span><span role="columnheader">Existing</span><span role="columnheader">Incoming</span><span role="columnheader">Result</span></div>
      ${rows.map(([k, l, i, t, txt]) => `<div class="dp-r ${t}" role="row"><span class="dp-f" role="cell">${ic(i, 'sm')}${l}</span><span role="cell" data-l="Existing">${k === 'client' ? cl(d.a[k]) : esc(d.a[k] || '—')}</span><span role="cell" data-l="Incoming">${k === 'client' ? cl(d.b[k]) : esc(d.b[k] || '—')}</span><span role="cell"><span class="dp-res ${t}">${ic(t === 'same' ? 'check' : t === 'near' ? 'equal-approx' : t === 'diff' ? 'x' : 'minus', 'sm')}${txt}</span></span></div>`).join('')}
     </div>
     <h3 class="dp-h3">Decision</h3>
     <div class="dp-opts">${opts.map(([v, l, i, sub, rec]) => `<button class="dp-opt ${rec ? 'rec' : ''}" data-act="dupAct" data-v="${v}" data-t="${l}"><span class="dp-opt-i">${ic(i, 'sm')}</span><span class="dp-opt-t"><b>${l}${rec && block ? '<em>Recommended</em>' : ''}</b><small>${sub}</small></span>${ic('chevron-right', 'sm')}</button>`).join('')}</div>
     <p class="dp-audit">${ic('shield-check', 'sm')}Every decision is written to the audit trail with your name and reason.</p>
    </div>
   </section>`;
}
ACT.selMail = el => { S.mail = el.dataset.id; rerender(); };
ACT.mailFilter = el => { S.mailF = el.dataset.v; const l = EMAILS.filter(e => S.mailF === 'All' || e.state === S.mailF || (S.mailF === 'Staged' && e.state === 'Thread linked')); if (l.length && !l.some(e => e.id === S.mail)) S.mail = l[0].id; rerender(); };
S.f2 = S.f2 || ''; S.f2F = S.f2F || 'All'; S.f2Q = '';
const f2Rows = () => CANDS.filter(c => c.group === 'Documents').slice(0, 14).sort((x, y) => y.day - x.day || x.docPct - y.docPct);
const f2Tone = d => d === 3 ? 'bad' : d === 2 ? 'warn' : 'info';
const f2Filtered = () => { const q = S.f2Q.trim().toLowerCase(); return f2Rows().filter(c => (S.f2F === 'All' || `Day ${c.day}` === S.f2F) && (!q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || ((clientBy(c.client) || {}).name || '').toLowerCase().includes(q))); };
const f2List = () => { const list = f2Filtered(); const cur = S.f2;
  return list.length ? list.map(c => `<button class="mb-mi ${c.id === cur ? 'on' : ''} ${c.day === 3 ? 'unread' : ''}" data-act="selF2" data-id="${c.id}">
    ${av(c.name)}<span class="mb-mt"><span class="mb-r1"><b>${esc(c.name)}</b><time>Day ${c.day}/3</time></span><span class="mb-subj">${esc((clientBy(c.client) || {}).name || c.client)} · ${esc(c.pkg)}</span>
     <span class="f2-mini"><span class="bar ${c.docPct > 70 ? 'ok' : 'warn'}"><i style="width:${c.docPct}%"></i></span><em>${c.docPct}%</em></span></span></button>`).join('')
    : `<div class="mb-none">${ic('search', 'lg')}<b>No candidates</b></div>`; };
window.f2Search = v => { S.f2Q = v; const l = $('#f2List'); if (l) l.innerHTML = f2List(); };
function intakeF2() {
  const all = f2Rows();
  const fl = ['All', 'Day 3', 'Day 2', 'Day 1'];
  const list = f2Filtered();
  const c = list.find(x => x.id === S.f2) || list[0] || all[0];
  S.f2 = c.id;
  const cl = clientBy(c.client) || { name: c.client };
  const got = Math.round(c.checks.length * c.docPct / 100);
  const docs = c.checks.map((k, i) => [k.label, i < got]);
  const steps = [[1, 'Link sent', 'Email + WhatsApp'], [2, 'Reminder', 'WhatsApp + call'], [3, 'Final notice', 'Then Insufficient']];
  return `<section class="mb-listcol">
    <div class="mb-lh"><div class="mb-search">${ic('search', 'sm')}<input type="search" placeholder="Search" value="${esc(S.f2Q)}" oninput="f2Search(this.value)" aria-label="Search candidates"></div>
     <div class="mb-filters">${fl.map(f => `<button class="${S.f2F === f ? 'on' : ''}" data-act="f2Filter" data-v="${f}">${f}</button>`).join('')}</div></div>
    <div class="mb-list" id="f2List">${f2List()}</div>
   </section>
   <section class="mb-read">
    <div class="mb-tool"><div class="row nowr tight">${[['copy', 'Copy upload link', 'Upload link copied'], ['phone', 'Call candidate', `Calling ${c.mobile}`], ['message-circle', 'WhatsApp', 'WhatsApp reminder sent']].map(([i, l, msg]) => `<button class="mb-ib" title="${l}" aria-label="${l}" data-act="toastAct" data-m="${esc(msg)}">${ic(i, 'sm')}</button>`).join('')}</div>
     <span class="mb-st lg ${f2Tone(c.day)}">Day ${c.day} of 3</span></div>
    <div class="mb-scroll">
     <div class="mb-from f2-who">${av(c.name, 'lg')}<div class="grow"><h2 class="mb-h">${esc(c.name)}</h2><span>${esc(cl.name)} · ${esc(c.pkg)} · <span class="mono">${c.id}</span></span></div>
      <button class="btn sm ghost" data-act="openCand" data-id="${c.id}">Open case${ic('arrow-right', 'sm')}</button></div>
     <div class="f2-meta"><div><small>Mobile</small><b>${c.mobile}</b></div><div><small>Email</small><b>${esc(c.email)}</b></div><div><small>Consent</small><b class="${c.consent === 'Pending' ? 'warn' : ''}">${c.consent === 'Pending' ? 'Pending' : 'Signed'}</b></div></div>
     ${c.day === 3 ? `<div class="mb-match bad">${ic('triangle-alert', 'sm')}<span>Last day — case moves to Insufficient tonight if documents are still missing.</span></div>` : ''}
     <div class="mb-sec"><h3 class="mb-sh">Reminders</h3>
      <ol class="f2-steps">${steps.map(([d, t, sub]) => `<li class="${d < c.day ? 'done' : d === c.day ? 'now ' + f2Tone(d) : ''}"><span class="f2-dot">${d < c.day ? ic('check', 'sm') : d}</span><div><b>${t}</b><small>${sub}</small></div></li>`).join('')}</ol></div>
     <div class="mb-sec"><h3 class="mb-sh">Documents <span>${got} of ${docs.length} received</span></h3>
      <div class="f2-prog"><span class="bar ${c.docPct > 70 ? 'ok' : 'warn'}"><i style="width:${c.docPct}%"></i></span><b>${c.docPct}%</b></div>
      <ul class="f2-docs">${docs.map(([n, ok]) => `<li class="${ok ? 'ok' : ''}"><span>${ic(ok ? 'check' : 'clock', 'sm')}</span>${esc(n)}</li>`).join('')}</ul></div>
    </div>
    <div class="mb-foot"><span class="mb-hint ${docs.length - got ? 'warn' : 'ok'}">${ic(docs.length - got ? 'clock' : 'check', 'sm')}${docs.length - got ? `${docs.length - got} pending` : 'All received'}</span>
     <div class="row nowr tight">${btn('Mark insufficient', { act: 'ntInsNow', data: `data-id="${c.id}"` })}${btn('Resend link', { c: 'primary', ic: 'refresh-cw', act: 'resendLink', data: `data-id="${c.id}"` })}</div></div>
   </section>`;
}
ACT.selF2 = el => { S.f2 = el.dataset.id; rerender(); };
ACT.f2Filter = el => { S.f2F = el.dataset.v; rerender(); };
S.f3 = S.f3 || 'X1'; S.f3F = S.f3F || 'All';
const F3_FILES = [
  { id: 'X1', name: 'Zentrix_Joiners_Dec.xlsx', client: 'ZTX', by: 'Rahul Menon', via: 'Client portal', time: '15:48', state: 'Needs fixes',
    rows: [[2, 'Aakash Verma', 'aakash.v@mail.example', '+91 98400 11223', 'Standard', ''], [3, 'Bindu Thomas', 'bindu.t@mail', '+91 98400 22334', 'Standard', 'Invalid email format'], [4, 'Chitra Nair', 'chitra.n@mail.example', '98400', 'Premium', 'Mobile must be 10 digits'], [5, 'Dinesh R', 'dinesh.r@mail.example', '+91 98400 44556', 'Standard', ''], [6, '', 'e.k@mail.example', '+91 98400 55667', 'Standard', 'Name is required'], [7, 'Farah Ali', 'farah.a@mail.example', '+91 98400 66778', 'Gold', 'Package "Gold" not in contract']] },
  { id: 'X2', name: 'Bluepeak_Freshers_B12.xlsx', client: 'BPB', by: 'Arun Prakash', via: 'Excel upload', time: '14:55', state: 'Needs fixes',
    rows: [[2, 'Gopi Krishnan', 'gopi.k@mail.example', '+91 98411 10001', 'Fresher', ''], [3, 'Hema Latha', 'hema.l@mail.example', '+91 98411 10002', 'Fresher', ''], [4, 'Irfan Basha', 'irfan.b@mail.example', '+91 98411 10003', 'Fresher', 'Mobile matches an existing candidate'], [5, 'Janani S', 'janani.s@mail.example', '+91 98411 10004', 'Fresher', ''], [6, 'Karthik M', 'karthik.m@mail.example', '+91 98411 10005', 'Fresher', '']] },
  { id: 'X3', name: 'Meridian_Lateral_Nov.xlsx', client: 'MRB', by: 'Priya Iyer', via: 'Client portal', time: 'Yesterday', state: 'Imported',
    rows: [[2, 'Lokesh Rao', 'lokesh.r@mail.example', '+91 98422 20001', 'BFSI', ''], [3, 'Meena Pillai', 'meena.p@mail.example', '+91 98422 20002', 'BFSI', ''], [4, 'Naveen Das', 'naveen.d@mail.example', '+91 98422 20003', 'BFSI', ''], [5, 'Oviya R', 'oviya.r@mail.example', '+91 98422 20004', 'BFSI', '']] },
];
const f3Bad = f => f.rows.filter(r => r[5]).length;
function intakeF3() {
  const f = F3_FILES.find(x => x.id === S.f3) || F3_FILES[0];
  const cl = clientBy(f.client) || { name: f.client };
  const bad = f3Bad(f), ok = f.rows.length - bad, done = f.state === 'Imported';
  const fl = ['All', 'Errors', 'Ready'];
  const shown = f.rows.filter(r => S.f3F === 'All' || (S.f3F === 'Errors' ? r[5] : !r[5]));
  return `<section class="mb-listcol">
    <div class="mb-lh"><button class="f3-drop" data-act="fakeUpload">${ic('upload', 'sm')}<span><b>Upload Excel</b><small>Drop a file or click to browse</small></span></button></div>
    <div class="mb-list">${F3_FILES.map(x => { const n = f3Bad(x); const c = clientBy(x.client) || { name: x.client }; return `<button class="mb-mi ${x.id === f.id ? 'on' : ''} ${x.state !== 'Imported' ? 'unread' : ''}" data-act="selF3" data-id="${x.id}">
      <span class="mb-ft xls">${ic('file-spreadsheet', 'sm')}</span><span class="mb-mt"><span class="mb-r1"><b>${esc(c.name)}</b><time>${x.time}</time></span><span class="mb-subj">${esc(x.name)}</span>
      <span class="mb-tags"><span class="mb-st ${x.state === 'Imported' ? 'ok' : n ? 'warn' : 'info'}">${x.state === 'Imported' ? 'Imported' : n ? `${n} error${n > 1 ? 's' : ''}` : 'Ready'}</span><span class="mb-tg">${x.rows.length} rows · ${x.via}</span></span></span></button>`; }).join('')}</div>
    <div class="f3-tpl"><button class="btn ghost sm" data-act="toastAct" data-m="Blank template downloaded">${ic('download', 'sm')}Blank template</button></div>
   </section>
   <section class="mb-read">
    <div class="mb-tool"><div class="mb-filters">${fl.map(x => `<button class="${S.f3F === x ? 'on' : ''}" data-act="f3Filter" data-v="${x}">${x}</button>`).join('')}</div>
     <span class="mb-st lg ${done ? 'ok' : bad ? 'warn' : 'info'}">${done ? 'Imported' : f.state}</span></div>
    <div class="mb-scroll">
     <div class="mb-from"><span class="mb-ft xls lg">${ic('file-spreadsheet')}</span><div class="grow"><h2 class="mb-h" style="margin:0 0 3px">${esc(f.name)}</h2><span>${esc(cl.name)} · ${esc(f.by)} · ${f.via}</span></div><time>${f.time}</time></div>
     <div class="f3-sum"><div class="ok"><b>${ok}</b><small>Ready</small></div><div class="${bad ? 'bad' : ''}"><b>${bad}</b><small>Errors</small></div><div><b>${f.rows.length}</b><small>Total rows</small></div></div>
     <div class="f3-rows">${shown.map(r => `<div class="f3-row ${r[5] ? 'err' : ''}"><span class="f3-n">${r[0]}</span>
       <div class="f3-c"><b>${r[1] ? esc(r[1]) : '<i>Name missing</i>'}</b><small>${esc(r[2])} · ${esc(r[3])}</small></div><span class="f3-p">${esc(r[4])}</span>
       ${r[5] ? `<span class="f3-e">${ic('circle-x', 'sm')}${esc(r[5])}</span>` : `<span class="f3-ok">${ic('check', 'sm')}</span>`}</div>`).join('') || `<div class="mb-none">${ic('search', 'lg')}<b>No rows</b></div>`}</div>
    </div>
    <div class="mb-foot">${bad && !done ? `<span class="mb-hint warn">${ic('info', 'sm')}Error rows go back to the client</span>` : '<span></span>'}
     <div class="row nowr tight">${done ? btn('View batch', { ic: 'arrow-right', act: 'go', data: 'data-r="batches"' }) : `${bad ? btn('Error file', { ic: 'download', act: 'errFile' }) : ''}${btn(`Import ${ok} rows`, { c: 'primary', ic: 'upload', act: 'importRows' })}`}</div></div>
   </section>`;
}
ACT.selF3 = el => { S.f3 = el.dataset.id; rerender(); };
ACT.f3Filter = el => { S.f3F = el.dataset.v; rerender(); };
S.f4 = S.f4 || 'new';
const F4_ENTRIES = [
  { id: 'E1', name: 'Vivek Anand', client: 'CFT', pkg: 'BFSI', mobile: '+91 98840 21456', email: 'vivek.a@mail.example', state: 'Draft', time: '16:10' },
  { id: 'E2', name: 'Sangeetha Rao', client: 'ZTX', pkg: 'Premium', mobile: '+91 99620 11873', email: 'sangeetha.r@mail.example', state: 'Link opened', time: '13:42', step: 2 },
  { id: 'E3', name: 'Pradeep Kumar', client: 'ORH', pkg: 'Healthcare', mobile: '+91 90031 55420', email: 'pradeep.k@mail.example', state: 'Link sent', time: '11:05', step: 1 },
  { id: 'E4', name: 'Divya Menon', client: 'MRB', pkg: 'BFSI', mobile: '+91 98407 66231', email: 'divya.m@mail.example', state: 'Uploading', time: 'Yesterday', step: 3 },
];
const f4Tone = st => st === 'Draft' ? 'warn' : st === 'Uploading' ? 'ok' : 'info';
function f4Form(e = {}) {
  const act = CLIENTS.filter(c => c.status === 'Active').map(c => [c.code, c.name]);
  return `<div class="f4-form">
    <div class="f4-sec"><h3 class="mb-sh">Client & package</h3><div class="f4-grid">${field('Client', sel(act, { ph: 'Select client', req: true, v: e.client }), { req: true })}${field('Package', sel(Object.keys(PACKAGES), { ph: 'Select package', req: true, v: e.pkg }), { req: true })}</div></div>
    <div class="f4-sec"><h3 class="mb-sh">Candidate</h3><div class="f4-grid">${field('Full name', inp({ ph: 'As per ID', req: true, v: e.name }), { req: true })}${field('Date of birth', inp({ t: 'date' }))}${field('Mobile', inp({ ph: '+91 98xxx xxxxx', req: true, v: e.mobile }), { req: true })}${field('Email', inp({ t: 'email', ph: 'name@example.com', req: true, v: e.email }), { req: true })}${field("Father's name", inp({ ph: 'Optional' }))}${field('Employee ID', inp({ ph: 'Optional' }))}</div></div>
    <div class="f4-sec"><h3 class="mb-sh">Options</h3><div class="f4-grid">${field('Priority', sel(['Normal', 'Urgent']))}${field('Language', sel(['English', 'Tamil', 'Hindi']))}</div></div>
  </div>`;
}
function intakeF4() {
  const e = F4_ENTRIES.find(x => x.id === S.f4);
  const isNew = !e, isDraft = e && e.state === 'Draft';
  const cl = e ? (clientBy(e.client) || { name: e.client }) : null;
  const steps = [[1, 'Link sent'], [2, 'Opened'], [3, 'Uploading'], [4, 'Submitted']];
  let pane;
  if (isNew || isDraft) {
    pane = `<div class="mb-tool"><b class="mb-tt">${isNew ? 'New candidate' : 'Draft'}</b>${isDraft ? `<span class="mb-st lg warn">Draft · ${e.time}</span>` : ''}</div>
     <div class="mb-scroll">${f4Form(e || {})}</div>
     <div class="mb-foot"><span class="mb-hint">${ic('send', 'sm')}Secure link goes by email + WhatsApp</span>
      <div class="row nowr tight">${btn(isDraft ? 'Discard' : 'Save draft', { act: 'toastAct', data: `data-m="${isDraft ? 'Draft discarded' : 'Draft saved'}"` })}${btn('Create & send link', { c: 'primary', ic: 'send', act: 'createF4' })}</div></div>`;
  } else {
    pane = `<div class="mb-tool"><div class="row nowr tight">${[['copy', 'Copy link', 'Upload link copied'], ['phone', 'Call', `Calling ${e.mobile}`]].map(([i, l, m]) => `<button class="mb-ib" title="${l}" aria-label="${l}" data-act="toastAct" data-m="${esc(m)}">${ic(i, 'sm')}</button>`).join('')}</div><span class="mb-st lg ${f4Tone(e.state)}">${e.state}</span></div>
     <div class="mb-scroll">
      <div class="mb-from f2-who">${av(e.name, 'lg')}<div class="grow"><h2 class="mb-h">${esc(e.name)}</h2><span>${esc(cl.name)} · ${esc(e.pkg)}</span></div><time>${e.time}</time></div>
      <div class="f2-meta"><div><small>Mobile</small><b>${e.mobile}</b></div><div><small>Email</small><b>${esc(e.email)}</b></div><div><small>Link expires</small><b>in ${7 - e.step} days</b></div></div>
      <div class="mb-sec"><h3 class="mb-sh">Progress</h3>
       <ol class="f4-track">${steps.map(([n, l]) => `<li class="${n < e.step ? 'done' : n === e.step ? 'now' : ''}"><span>${n < e.step ? ic('check', 'sm') : n}</span>${l}</li>`).join('')}</ol></div>
     </div>
     <div class="mb-foot"><span></span><div class="row nowr tight">${btn('Edit details', { ic: 'pencil', act: 'toastAct', data: 'data-m="Editing opened"' })}${btn('Resend link', { c: 'primary', ic: 'refresh-cw', act: 'toastAct', data: `data-m="Link re-sent to ${esc(e.name)}"` })}</div></div>`;
  }
  return `<section class="mb-listcol">
    <div class="mb-lh"><button class="f3-drop ${S.f4 === 'new' ? 'on' : ''}" data-act="selF4" data-id="new">${ic('user-plus', 'sm')}<span><b>New candidate</b><small>Enter details manually</small></span></button></div>
    <div class="mb-list">${F4_ENTRIES.map(x => `<button class="mb-mi ${x.id === S.f4 ? 'on' : ''}" data-act="selF4" data-id="${x.id}">${av(x.name)}<span class="mb-mt"><span class="mb-r1"><b>${esc(x.name)}</b><time>${x.time}</time></span><span class="mb-subj">${esc((clientBy(x.client) || {}).name || x.client)} · ${esc(x.pkg)}</span><span class="mb-tags"><span class="mb-st ${f4Tone(x.state)}">${x.state}</span></span></span></button>`).join('')}</div>
   </section>
   <section class="mb-read">${pane}</section>`;
}
ACT.selF4 = el => { S.f4 = el.dataset.id; rerender(); };
ACT.createF4 = el => { if (!validate(el.closest('.mb-read'))) { toast('Please complete the required fields', 'warn'); return; } toast('Candidate created · secure link sent'); };
function candForm() {
  return `<div class="form-grid">
   ${field('Client', sel(CLIENTS.filter(c => c.status === 'Active').map(c => [c.code, c.name]), { ph: 'Select client', req: true }), { req: true })}
   ${field('Package', sel(Object.keys(PACKAGES), { ph: 'Select package', req: true }), { req: true, hint: 'Checklist is computed from the package' })}
   ${field('Full name (as per ID)', inp({ ph: 'e.g. Aravind Raman', req: true }), { req: true })}
   ${field('Date of birth', inp({ t: 'date' }), { hint: 'Structured dates only — no free text' })}
   ${field('Mobile', inp({ ph: '+91 98xxx xxxxx', req: true }), { req: true })}
   ${field('Email', inp({ t: 'email', ph: 'name@example.com', req: true }), { req: true })}
   ${field("Father's name", inp({ ph: 'Used for R3 duplicate matching' }))}
   ${field('Priority', sel(['Normal', 'Urgent (Manager override)']))}
   ${field('Preferred language', sel(['English', 'Tamil', 'Hindi']))}
   ${field('Client reference / employee ID', inp({ ph: 'Optional' }))}
  </div>`;
}
function intakeUnmapped() {
  return `<div class="ih-bh"><div><h2>${ic('at-sign')}Unmapped inbox</h2><p>Emails from senders that don't match any client. Free-mail senders can only be mapped by exact address.</p></div></div>
  <div class="ih-tri"><div class="ih-case warn"><span class="avatar lg">?</span><div class="who"><b>ravi.k@gmail.example</b><p>"Candidate details for verification" · today 15:20 · 4 attachments · 2 candidates detected</p>
   <div class="ih-ai">${ic('sparkles')}<span>Suggested client: <b>Kaveri Logistics</b> (mentions Hosur plant)</span>${confBar(.71)}</div></div>
   <div class="row tight">${btn('Reject', { c: 'ghost', act: 'toastAct', data: 'data-m="Email rejected · sender notified"' })}${btn('Map to client', { c: 'primary', act: 'mapSender', ic: 'link-2' })}</div></div></div>`;
}
function intakeExc() {
  const ex = [['ST-3420', 'Kaveri Logistics', 'Driver – Murugan S', 'DOB missing; Aadhaar image unreadable', 'F1 Email', 'bad'], ['ST-3421', 'Bluepeak BPO', 'Row 14 – Neha', 'Mobile duplicates an existing candidate (R2)', 'F3 Excel', 'warn'], ['ST-3424', 'Orbit Health', 'Staff nurse – Rincy', 'Package not mapped in contract', 'F1 Email', 'warn'], ['ST-3426', 'Coromandel Fintech', 'Vivek Anand', 'Consent artefact missing for credit check', 'F4 Internal', 'bad']];
  return `<div class="ih-bh"><div><h2>${ic('triangle-alert')}Exception queue</h2><p>Staged records that cannot become candidates until fixed</p></div><span class="chip bad">${ex.length} blocked</span></div>
  <div class="ih-tri">${ex.map(e => `<div class="ih-case ${e[5]}"><span class="li-ic ${e[5]}">${ic(e[5] === 'bad' ? 'circle-x' : 'triangle-alert')}</span><div class="who"><b>${e[2]}</b><p><span class="mono">${e[0]}</span> · ${e[1]} · ${e[4]}</p><div class="issue">${e[3]}</div></div><div class="row tight">${btn('Correct', { c: 'sm primary', act: 'newCand', ic: 'pencil' })}</div></div>`).join('')}</div>`;
}
ACT.ackMail = () => modal('Auto-acknowledgement', `<div class="callout u-mb-3">${ic('info')}<div>Sent from the client's mapped mailbox and linked to the same thread.</div></div>${field('To', inp({ v: 'hr.bgv@zentrix.example' }))}<div style="height:10px"></div>${field('Message', ta({ v: 'Dear Rahul,\n\nWe have received verification requests for 3 candidates (Aravind Raman, Bhavana Subramanian, Charan Iyer).\n\nMissing documents:\n• Charan Iyer – all documents (secure upload link sent to the candidate)\n• Bhavana Subramanian – UG consolidated marksheet\n\nTAT starts as per the agreed SLA start event.\n\nRegards,\nSquare BGV Desk' }))}`, { ok: 'Send acknowledgement', onOk: () => toast('Acknowledgement sent via Zoho Mail') });
ACT.createFromMail = () => modal('Create candidates from email', `<div class="col">${[['Aravind Raman', 'Created', 'ok', 'Checklist: Standard (8 checks) · assigned to Lakshmi V'], ['Bhavana Subramanian', 'Created + flagged', 'info', 'R5 re-verification: prior case CAN-21877 referenced'], ['Charan Iyer', 'Needs field', 'warn', 'Mobile missing — fill before creation']].map(([n, s, t, d]) => `<div class="doc-tile"><span class="li-ic ${t}">${ic(t === 'warn' ? 'triangle-alert' : 'check')}</span><div class="grow"><b>${n}</b><div class="faint small">${d}</div></div>${tchip(s, t)}</div>`).join('')}${field('Mobile for Charan Iyer', inp({ ph: '+91 …', req: true }), { req: true, hint: 'Normalised to E.164 · used for WhatsApp upload link' })}</div>`, { ok: 'Create 3 candidates', onOk: () => { toast('3 candidates created · checklists applied · auto-assigned to Data Entry · upload links sent'); const m = EMAILS.find(x => x.id === S.mail) || EMAILS[0]; if (m.client) ntFire('new', { c: { name: m.subj, client: m.client }, client: m.snippet }); } });
ACT.mapSender = () => modal('Map sender to client', `${field('Sender', inp({ v: 'ravi.k@gmail.example', ro: true }))}<div style="height:12px"></div>${field('Client', sel(CLIENTS.map(c => [c.code, c.name]), { ph: 'Select client', req: true }), { req: true })}<div style="height:12px"></div>${field('Mapping type', sel(['Exact address only (free-mail)', 'Approved domain']), { hint: 'Free-mail domains can only be mapped by exact address. Domains must be unique across clients.' })}`, { ok: 'Map & link', onOk: () => toast('Sender mapped · email moved to staging') });
ACT.docPreview = el => modal(esc(el.dataset.n), `<div class="report-paper" style="min-height:300px"><div class="wm">SQUARE · PREVIEW</div><h3>Document preview</h3><p style="margin-top:8px;color:#4a5374">OCR extracted fields</p><table><tr><th>Field</th><th>Value</th><th>Confidence</th></tr><tr><td>Employee name</td><td>Aravind Raman</td><td>0.98</td></tr><tr><td>Employer</td><td>Wipro Ltd</td><td>0.97</td></tr><tr><td>Date of joining</td><td>12-07-2019</td><td>0.94</td></tr><tr><td>Date of exit</td><td>28-02-2024</td><td>0.91</td></tr><tr><td>Designation</td><td>Senior Software Engineer</td><td>0.89</td></tr></table></div>`, { size: 'lg', foot: `<button class="btn" data-act="closeAll">Close</button><button class="btn primary" data-act="closeAll">Accept extraction</button>` });
ACT.resendLink = el => toast(`Upload link re-sent to ${CANDS.find(c => c.id === el.dataset.id).name} via email + WhatsApp`);
ACT.fakeUpload = () => toast('File received · parsing with client template', 'info');
ACT.errFile = () => toast('Error file generated with 4 flagged rows');
ACT.importRows = () => toast('2 candidates imported · 4 rows returned to client with reasons');
ACT.newCand = () => modal('New candidate · internal entry (F4)', candForm(), { size: 'lg', sub: 'Creates the record, links client & package, and sends a signed 7-day OTP link', ok: 'Create & send link', onOk: () => toast('Candidate created · auto-assigned to Data Entry · secure link sent by email + WhatsApp') });
ACT.createCand = el => { if (!validate(el.closest('.card-b'))) { toast('Please complete the required fields', 'warn'); return; } toast('Candidate created and secure link sent'); };
ACT.excelUpload = () => { closeAll(true); S.tab.intake = 'f3'; go('intake'); };

/* ---------- DUPLICATES ---------- */
S.dupe = 'D-119';
VIEWS.duplicates = () => {
  const d = DUPES.find(x => x.id === S.dupe);
  const f = ['name', 'client', 'pan', 'dob', 'mobile', 'father', 'id'];
  const same = k => d.a[k] && d.a[k] === d.b[k];
  return `${head('Duplicate review', 'Identifiers are matched as keyed hashes (HMAC-SHA256), mobiles normalised to E.164, names compared phonetically. Reviewers link, merge (audited) or confirm distinct.', btn('Configure rules', { ic: 'sliders-horizontal', act: 'go', data: 'data-r="settings"' }))}
  <div class="grid g-side">
   ${card('Review queue', `<div class="list u-bleed">${DUPES.map(x => `<div class="li" data-act="selDupe" data-id="${x.id}" style="cursor:pointer;${x.id === d.id ? 'background:var(--accent-soft)' : ''}"><span class="score" style="background:${x.score === 100 ? 'var(--bad-soft);color:var(--bad)' : typeof x.score === 'number' ? 'var(--warn-soft);color:var(--warn)' : 'var(--info-soft);color:var(--info)'}">${x.score}</span><div class="meta"><b>${x.b.name}</b><small>${x.rule} · ${clientBy(x.b.client).name}</small></div>${ic('chevron-right', 'sm')}</div>`).join('')}</div>`, { sub: `${DUPES.length} open · R1 blocks automatically` })}
   <div class="card"><div class="card-h"><div><h3>${d.rule} · score ${d.score}</h3><p>${d.action}</p></div>${tchip(d.id, 'accent')}</div><div class="card-b">
    <div class="tbl-wrap"><table class="cmp"><thead><tr><th>Field</th><th>Existing record</th><th>Incoming record</th><th>Match</th></tr></thead><tbody>${f.map(k => `<tr class="${same(k) ? 'flag-w' : ''}"><td class="faint">${{ name: 'Name', client: 'Client', pan: 'PAN (hash)', dob: 'Date of birth', mobile: 'Mobile', father: "Father's name", id: 'Record' }[k]}</td><td>${esc(d.a[k] || '—')}</td><td>${esc(d.b[k] || '—')}</td><td>${same(k) ? tchip('Exact', 'warn') : k === 'name' ? tchip('Phonetic 0.93', 'info') : '<span class="faint">—</span>'}</td></tr>`).join('')}</tbody></table></div>
    ${d.rule.startsWith('R4') ? `<div class="callout u-mt-14px">${ic('lock')}<div>Cross-client match is informational only. No data from the other client's case is shared.</div></div>` : ''}
    <hr class="divider"><div class="row end">${btn('Confirm distinct', { act: 'dupAct', data: 'data-v="Confirmed distinct"', ic: 'split' })}${btn('Merge (audited)', { act: 'dupAct', data: 'data-v="Merged"', ic: 'merge' })}${btn('Link to existing', { c: 'primary', act: 'dupAct', data: 'data-v="Linked to existing case"', ic: 'link-2' })}</div>
   </div></div>
  </div>
  <div class="section-t"><h2>Duplicate rules</h2><span class="faint small">Configurable per client</span></div>
  <div class="grid g3">${[['R1 Exact identifier', 'Same client + PAN hash, or Aadhaar last-4 + DOB', '100 — block, link existing', 'bad'], ['R2 Contact', 'Same client + mobile or email + name similarity ≥ 0.9', '80 — review queue', 'warn'], ['R3 Demographic', "Same client + similar name + DOB + father's name", '70 — review queue', 'warn'], ['R4 Cross-client', 'Same PAN hash, different client', 'Info — allowed, no data shared', 'info'], ['R5 Re-verification', 'Same client, prior case closed > N days', 'Info — flag & reference prior case', 'info']].map(([t, m, a, tone]) => `<div class="card kpi"><div class="row between"><b>${t}</b>${tchip(a.split(' — ')[0], tone)}</div><p class="muted small">${m}</p><p class="small"><b>Action:</b> ${a.split(' — ')[1]}</p></div>`).join('')}</div>`;
};
ACT.selDupe = el => { S.dupe = el.dataset.id; rerender(); };
// on phones, picking an item opens it full-screen (list ↔ reading pane)
['selMail', 'selF2', 'selF3', 'selF4', 'selDupe'].forEach(k => { const f = ACT[k]; ACT[k] = (el, e) => { S.mbM = true; f(el, e); if (matchMedia('(max-width:700px)').matches) { const sh = $('.mb-shell'); if (sh) sh.scrollIntoView({ block: 'start' }); } }; });
ACT.dupAct = el => reasonDlg(el.dataset.t || (el.dataset.v === 'Merged' ? 'Merge records' : el.textContent.trim()), 'This decision is written to the audit trail with your name and reason.', 'Confirm', () => toast(`${el.dataset.v} · audit entry created`), { label: 'Reviewer note' });

/* ---------- CANDIDATES ---------- */
const pkgL = c => /package$|checks$/i.test(c.pkg) ? c.pkg : `${c.pkg} package`;
const CGROUPS = [['All', 'All candidates', 'users'], ['Documents', 'Collecting documents', 'folder-kanban'], ['Verification', 'In verification', 'shield-check'], ['Waiting on client', 'On hold · waiting', 'circle-pause'], ['QC', 'Quality check', 'clipboard-check'], ['Terminal', 'Completed', 'circle-check']];
const CSTAGE = { Documents: 'Collecting documents', Verification: 'In verification', 'Waiting on client': 'Waiting on client', QC: 'Quality check', Terminal: 'Completed' };
const caseOwner = c => c.group === 'Documents' ? c.de : c.group === 'QC' ? 'Vignesh Murali' : c.exec;
Object.assign(ICONS, { 'panel-right': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>', 'table-2': '<path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>' });
S.clView = S.clView || 'preview'; S.clQ = ''; S.clClient = '';
const clTone = c => { const t = stBy(c.status).tone; return ['ok', 'warn', 'bad', 'info'].includes(t) ? t : t === 'pause' ? 'warn' : 'info'; };
const clRows = () => {
  const grp = S.tab.cgrp || 'All', q = S.clQ.trim().toLowerCase();
  return scoped().filter(c => (grp === 'All' || c.group === grp) && (!S.clClient || c.client === S.clClient)
    && (!q || `${c.name} ${c.id} ${c.mobile} ${c.pan} ${(clientBy(c.client) || {}).name || ''}`.toLowerCase().includes(q)))
    .sort((x, y) => (y.nw && y.group === 'Documents' ? 1 : 0) - (x.nw && x.group === 'Documents' ? 1 : 0) || (x.nw && y.nw ? y.created - x.created : 0) || (x.group === 'Terminal') - (y.group === 'Terminal') || (y.priority === 'Urgent') - (x.priority === 'Urgent') || y.pct - x.pct);
};
const clList = () => {
  const rows = clRows();
  return rows.length ? rows.map(c => `<button class="mb-mi ${c.id === S.clSel ? 'on' : ''} ${c.priority === 'Urgent' && c.group !== 'Terminal' ? 'unread' : ''}" data-act="clSel" data-id="${c.id}">
    ${av(c.name)}<span class="mb-mt"><span class="mb-r1"><b>${esc(c.name)}</b><time>${c.id}</time></span>
    <span class="mb-subj">${esc((clientBy(c.client) || {}).name || c.client)} · ${esc(c.pkg)}</span>
    <span class="cl-mi-st"><span class="mb-st ${clTone(c)}">${esc(c.status)}</span>${c.group === 'Terminal' ? '<em class="cl-tat">Done</em>' : `<em class="cl-tat ${slaTone(c.pct, c.group === 'Waiting on client')}">${c.pct}% TAT</em>`}</span></span></button>`).join('')
    : `<div class="mb-none">${ic('search', 'lg')}<b>No candidates</b><span>Try another stage or search.</span></div>`;
};
window.clSearch = v => { S.clQ = v; const l = $('#clList'); if (l) l.innerHTML = clList(); };
window.clClientSet = v => { S.clClient = v; S.clM = false; rerender(); };
function clPreview(c) {
  if (!c) return `<section class="mb-read"><div class="mb-none cl-empty">${ic('users', 'lg')}<b>Select a candidate</b><span>Their case summary appears here.</span></div></section>`;
  const cl = clientBy(c.client) || { name: c.client };
  const [nowT, nowS, nowI, nxL, nxA, nxD] = caseNext(c);
  const paused = c.group === 'Waiting on client';
  const steps = ['Intake', 'Documents', 'Batched', 'Verification', 'QC', 'Report', 'Closed'];
  const cur = c.group === 'Documents' ? 1 : c.status === 'Batched' ? 2 : c.group === 'Verification' || paused ? 3 : c.group === 'QC' ? 4 : c.status === 'Closed' ? 6 : 5;
  const result = { G: 'Clear', A: 'Needs review', R: 'Adverse', N: 'In progress' }[c.result];
  const tone = paused ? 'hold' : c.group === 'Terminal' ? 'done' : c.pct >= 100 ? 'late' : 'live';
  return `<section class="mb-read">
    <div class="mb-tool"><button class="mb-back" data-act="clBack" aria-label="Back to candidate list">${ic('arrow-left', 'sm')}<span>Back</span></button><div class="row nowr tight">${[['send', ivSendL(ivGet(c)), 'ivSend'], ['phone-call', 'Log call', 'logCall'], ['copy', 'Copy invitation link', 'ivCopy']].map(([i, l, act]) => `<button class="mb-ib" title="${l}" aria-label="${l}" data-act="${act}" data-id="${c.id}">${ic(i, 'sm')}</button>`).join('')}</div>
     <span class="row nowr tight">${c.priority === 'Urgent' ? tchip('Urgent', 'bad') : ''}${chip(c.status)}</span></div>
    <div class="mb-scroll">
     <div class="cl-who">${av(c.name, 'lg')}<div class="grow"><h2>${esc(c.name)}</h2><span>${c.id} · created ${fmtDs(c.created)} · ${esc(c.source)}</span></div></div>
     <div class="cl-facts"><div><small>Client</small><b>${esc(cl.name)}</b></div><div><small>Package</small><b>${esc(c.pkg)}</b></div><div><small>Owner</small><b>${esc(caseOwner(c))}</b></div><div><small>Due date</small><b>${fmtD(c.due)}</b></div></div>
     ${ivStrip(c)}
     ${caseStage(c)}
     <div class="cl-stats">
      <div><small>Checks complete</small><b>${c.done} of ${c.total}</b>${bar(c.done / c.total * 100, 'ok')}</div>
      <div><small>TAT used</small>${c.group === 'Terminal' ? '<b>Clock stopped</b>' : sla(c.pct, paused)}</div>
      <div><small>Result</small><span class="cv-res">${gar(c.result)}<b>${result}</b></span></div>
     </div>
     <h3 class="mb-sh">Checks <span>${c.total}</span></h3>
     <div class="cl-checks">${c.checks.map(k => { const fin = stBy(k.status).g === 'Terminal'; return `<div class="cl-ck"><span class="cl-ck-ic ${fin ? 'ok' : ''}">${ic(fin ? 'check' : CHECK_IC[k.cat] || 'circle-dot', 'sm')}</span><span class="cl-ck-n"><b>${esc(k.label)}</b><small>${esc(k.assignee)}</small></span>${chip(k.status)}</div>`; }).join('')}</div>
    </div>
    <div class="mb-foot"><span class="mb-hint ${c.total - c.done ? 'warn' : 'ok'}">${ic(c.total - c.done ? 'clock' : 'check', 'sm')}${c.total - c.done ? `${c.total - c.done} check${c.total - c.done > 1 ? 's' : ''} open` : 'All checks complete'}</span>
     <div class="row nowr tight">${btn(nxL, { act: nxA, data: nxD })}${btn('Open full case', { c: 'primary', ic: 'arrow-right', act: 'openCand', data: `data-id="${c.id}"` })}</div></div>
   </section>`;
}
const clDue = c => {
  if (c.group === 'Terminal') return `<span class="cd-due"><b>${fmtDs(c.due)}</b><small>Closed</small></span>`;
  const d = Math.round((c.due - TODAY) / 864e5);
  return `<span class="cd-due ${d < 0 ? 'late' : d <= 2 ? 'soon' : ''}"><b>${fmtDs(c.due)}</b><small>${d < 0 ? `${-d} day${d === -1 ? '' : 's'} late` : d === 0 ? 'Due today' : `in ${d} day${d === 1 ? '' : 's'}`}</small></span>`;
};
const clTat = c => {
  if (c.group === 'Terminal') return '<span class="cd-tat done">Completed</span>';
  const paused = c.group === 'Waiting on client', tone = slaTone(c.pct, paused);
  const l = paused ? 'Paused' : c.pct >= 100 ? 'Breached' : c.pct >= 70 ? 'At risk' : 'On track';
  return `<span class="cd-tat ${tone}"><i></i>${l}<b>${c.pct}%</b></span>`;
};
const clSeg = c => `<div class="cd-seg" title="${c.done} of ${c.total} checks complete"><span class="cd-seg-bar">${Array.from({ length: c.total }, (_, i) => `<i class="${i < c.done ? 'on' : ''}"></i>`).join('')}</span><small><b>${c.done}</b>/${c.total}</small></div>`;
function clTable(rows) {
  return table('candList', {
    key: 'id', rows, open: 'openCand', ps: 12, ph: 'Search name, case ID, PAN or mobile…', text: c => `${c.name} ${c.id} ${c.client} ${(clientBy(c.client) || {}).name || ''} ${c.mobile} ${c.status} ${c.batchId || ''}`,
    filters: [{ k: 'client', l: 'Client', opts: CLIENTS.slice(0, 7).map(c => c.code) }, { k: 'status', l: 'Status', opts: STATUSES.map(s => s.s) }, { k: 'priority', l: 'Priority', opts: ['Urgent', 'Normal'] }],
    bulk: [{ l: 'Reassign', ic: 'shuffle', act: 'bulkReassign' }, { l: 'Send reminder', ic: 'message-circle', act: 'bulkRemind' }, { l: 'Mark urgent', ic: 'flag', act: 'bulkUrgent' }],
    hidden: ['batchId', 'result', 'created', 'source', 'ivInv', 'ivLink', 'ivPct', 'ivDoc', 'ivLast'],
    cols: [
      { k: 'name', l: 'Candidate', r: c => `<div class="cd-who">${av(c.name)}<div><b>${esc(c.name)}${c.priority === 'Urgent' && c.group !== 'Terminal' ? '<span class="cd-flag">Urgent</span>' : ''}</b><small>${c.id}</small></div></div>` },
      { k: 'client', l: 'Client', r: c => `<div class="cd-client"><b>${esc((clientBy(c.client) || {}).name || c.client)}</b><small>${esc(pkgL(c))}</small></div>`, csv: c => `${c.client} / ${c.pkg}` },
      { k: 'status', l: 'Status', r: c => chip(c.status) },
      { k: 'done', l: 'Checks', r: c => clSeg(c), sv: c => c.done / c.total, csv: c => `${c.done}/${c.total}` },
      { k: 'pct', l: 'TAT', r: c => clTat(c), sv: c => c.group === 'Terminal' ? -1 : c.pct, csv: c => `${c.pct}%` },
      { k: 'due', l: 'Due', r: c => clDue(c), sv: c => +c.due, csv: c => fmtD(c.due) },
      { k: 'owner', l: 'Owner', r: c => `<span class="cd-own">${av(caseOwner(c), 'sm')}<span>${esc(caseOwner(c))}</span></span>`, sv: c => caseOwner(c), csv: c => caseOwner(c) },
      { k: 'batchId', l: 'Batch', r: c => c.batchId ? `<span class="mono small">${c.batchId}</span>` : '<span class="cd-muted">Not batched</span>' },
      { k: 'result', l: 'Result', r: c => gar(c.result) },
      { k: 'created', l: 'Created', r: c => `<span class="small nowrap">${fmtDs(c.created)}</span>`, sv: c => +c.created },
      { k: 'source', l: 'Source', r: c => `<span class="small">${c.source}</span>` },
      ...ivCols(),
      { k: 'act', l: '', sort: false, cls: 'cd-actc', r: c => `<div class="cd-acts"><button class="btn xs ghost icon" data-act="openCand" data-id="${c.id}" title="Open case" aria-label="Open case for ${esc(c.name)}">${ic('eye', 'sm')}</button><button class="btn xs ghost icon" data-act="rowMenu" data-id="${c.id}" aria-label="More actions for ${esc(c.name)}">${ic('ellipsis', 'sm')}</button></div>` }],
  });
}
VIEWS.candidates = () => {
  const grp = S.tab.cgrp || 'All';
  const all = scoped();
  const count = g => g === 'All' ? all.length : all.filter(c => c.group === g).length;
  const view = S.clView;
  const rows = clRows();
  if (!rows.some(c => c.id === S.clSel)) S.clSel = rows[0] ? rows[0].id : null;
  const picked = CANDS.find(c => c.id === S.clSel);
  const clients = [...new Set(all.map(c => c.client))].map(k => [k, (clientBy(k) || {}).name || k]);
  return `<div class="fx-head">${phIntro()}<h1>${phTitle('Candidates')}</h1><p>Find a candidate and see where their case is.</p></div>
   </div>
  <div class="cl-bar">
   <div class="cl-stages" role="tablist" aria-label="Filter by stage">${CGROUPS.map(([k, l, i]) => `<button role="tab" aria-selected="${k === grp}" class="${k === grp ? 'on' : ''}" data-act="cgrp" data-v="${k}">${ic(i, 'sm')}<span>${l}</span><em>${count(k)}</em></button>`).join('')}</div>
   <div class="cl-view" role="group" aria-label="View">${[['preview', 'Preview', 'panel-right'], ['table', 'Table', 'table-2']].map(([k, l, i]) => `<button class="${view === k ? 'on' : ''}" aria-pressed="${view === k}" data-act="clView" data-v="${k}" title="${l} view">${ic(i, 'sm')}<span>${l}</span></button>`).join('')}</div>
  </div>
  ${view === 'table' ? `<div class="mt mt-cand">${clTable(all.filter(c => grp === 'All' || c.group === grp).sort((x, y) => (y.nw ? 1 : 0) - (x.nw ? 1 : 0) || (x.nw && y.nw ? y.created - x.created : 0)))}</div>` : `<div class="cl-shell ${S.clM ? 'm-read' : 'm-list'}">
   <section class="mb-listcol">
    <div class="mb-lh"><div class="mb-search">${ic('search', 'sm')}<input type="search" placeholder="Search name, ID, mobile" value="${esc(S.clQ)}" oninput="clSearch(this.value)" aria-label="Search candidates"></div>
     <div class="cl-lf">${sel([['', 'All clients'], ...clients], { v: S.clClient, c: 'sm', attr: 'onchange="clClientSet(this.value)" aria-label="Filter by client"' })}<span>${rows.length} shown</span></div></div>
    <div class="mb-list" id="clList">${clList()}</div>
   </section>
   ${clPreview(picked)}
  </div>`}`;
};
ACT.clSel = el => { S.clSel = el.dataset.id; $$('#clList .mb-mi').forEach(b => b.classList.toggle('on', b.dataset.id === S.clSel)); const p = $('.cl-shell .mb-read'); if (p) p.outerHTML = clPreview(CANDS.find(c => c.id === S.clSel)); };
// phones: list ↔ full-screen preview (like the Inbox)
const clMobileView = on => { S.clM = on; const sh = $('.cl-shell'); if (!sh) return; sh.classList.toggle('m-read', on); sh.classList.toggle('m-list', !on); if (matchMedia('(max-width:700px)').matches) sh.scrollIntoView({ block: 'start' }); };
{ const f = ACT.clSel; ACT.clSel = el => { f(el); clMobileView(true); }; }
ACT.clBack = () => clMobileView(false);
ACT.clView = el => { S.clView = el.dataset.v; S.clM = false; rerender(); };
ACT.cgrp = el => { S.tab.cgrp = el.dataset.v; S.clM = false; rerender(); };
ACT.rowMenu = (el, e) => { e.stopPropagation(); menu(el, [{ l: 'View candidate profile', ic: 'user', act: 'openCand', data: `data-id="${el.dataset.id}"` }, ...ivItems(CANDS.find(c => c.id === el.dataset.id)), { l: 'Reassign…', ic: 'shuffle', act: 'reassignOne', data: `data-id="${el.dataset.id}"` }, { l: 'Put on hold…', ic: 'circle-pause', act: 'holdOne', data: `data-id="${el.dataset.id}"` }, '-', { l: 'Stop all checks…', ic: 'circle-x', act: 'stopOne', danger: true, data: `data-id="${el.dataset.id}"` }]); };
ACT.toastAct = el => toast(el.dataset.m);
ACT.raSugg = el => { const s = $('#raTo'); if (!s) return; s.value = el.dataset.id; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); s.focus(); };
ACT.reassignOne = el => reassignDlg(1);
ACT.holdOne = () => reasonDlg('Put candidate on hold', 'The SLA clock pauses with this reason; resuming extends the due date.', 'Pause SLA & hold', () => toast('Candidate on hold · SLA paused'), { extra: field('Hold reason code', sel(['Client request', 'Candidate unavailable', 'Awaiting client clarification', 'Other'])) + '<div style="height:12px"></div>' });
ACT.stopOne = el => reasonDlg('Stop all checks', 'Client-instructed stop. Completed work is billed partially as per contract.', 'Stop checks', r => { toast('Checks stopped · partial billing line created', 'warn'); ntFire('stop', { c: ntCase(el), client: 'Please stop all checks.', remarks: r }); }, { danger: true });
ACT.bulkReassign = el => reassignDlg(TBL[el.dataset.t].sel.size);
ACT.bulkRemind = el => toast(`Reminder sent to ${TBL[el.dataset.t].sel.size} candidates (WhatsApp + email)`);
ACT.bulkUrgent = el => reasonDlg('Mark as urgent', 'Manager urgent override moves these to the top of the FIFO queue.', 'Apply override', () => toast(`${TBL[el.dataset.t].sel.size} candidates marked urgent`));
function reassignDlg(n) {
  reasonDlg(`Reassign ${n} item${n > 1 ? 's' : ''}`, 'Previous assignment is closed (not deleted), the assignee is notified and the original TAT is preserved.', 'Reassign', () => toast(`${n} item${n > 1 ? 's' : ''} reassigned · SLA clock unchanged`), { extra: (() => { const pool = USERS.filter(u => u.cap && u.status === 'Active'), best = pool.slice().sort((a, b) => a.load / a.cap - b.load / b.cap)[0]; return `<div class="form-grid u-mb-3">${field('Assign to', sel(pool.map(u => [u.id, `${u.name} — ${u.load}/${u.cap}`]), { ph: 'Choose user', req: true, id: 'raTo' }), { req: true })}${field('Suggested · least-loaded', best ? `<button type="button" class="sugg" data-act="raSugg" data-id="${best.id}" title="Assign to ${esc(best.name)} — least-loaded (${best.load}/${best.cap})">${ic('sparkles', 'sm')}<span><b>${esc(best.name)}</b> · ${best.load}/${best.cap}</span></button>` : '<span class="faint small">No one available</span>')}</div>`; })() });
}

/* ---------- CANDIDATE CASE FILE ---------- */
ACT.openCand = el => { if (isClient()) { closeAll(true); ACT.portalCand(el); return; } S.cand = el.dataset.id; S.tab.cform = null; closeAll(true); if (S.route === 'candidate') { try { history.pushState({ sqi: NAVH.i + 1, cand: S.cand }, '', '#candidate'); } catch (e) { } NAVH.i++; render(); } else go('candidate'); };
const CHECK_IC = { Employment: 'briefcase', Education: 'graduation-cap', Address: 'map-pin', Identity: 'id-card', Criminal: 'gavel', Financial: 'credit-card', Reference: 'phone', Gap: 'calendar', Database: 'database', Medical: 'activity', Integrity: 'scan-line' };
const caseNext = c => {
  const open = c.total - c.done;
  if (c.group === 'Documents') {
    const r = ivGet(c), d = `data-id="${c.id}"`;
    if (r.app !== 'Submitted') return r.inv === 'Not Sent' ? ['Invitation not sent', 'Send the link so the candidate can start', 'send', 'Send invitation', 'ivSend', d] : ['Waiting for documents', `${c.docPct}% uploaded · reminder call day ${c.day} of 3`, 'folder-kanban', 'Resend invitation', 'ivSend', d];
    return { 'Under Review': ['Documents under review', 'Check each document, then pass the case to data entry', 'eye', 'Ready for data entry', 'ivDocSt', `${d} data-v="Ready for Data Entry"`], 'Ready for Data Entry': ['Ready for data entry', 'All documents are in — add the case to a batch', 'layers', 'Create batch', 'createBatch', ''] }[r.doc] || ['Documents received', 'The candidate has submitted the application', 'folder-kanban', 'Start review', 'ivDocSt', `${d} data-v="Under Review"`];
  }
  if (c.status === 'Batched') return ['Ready for allocation', 'Batched — waiting to be assigned to a verifier', 'layers', 'Allocate', 'go', 'data-r="allocation"'];
  if (c.group === 'Waiting on client') return ['On hold', 'TAT paused — waiting for client or candidate input', 'circle-pause', 'Log call', 'logCall', ''];
  if (c.group === 'QC') return ['In quality check', 'All checks done — the report is being reviewed', 'clipboard-check', 'Open in QC', 'go', 'data-r="qc"'];
  if (c.group === 'Terminal') return ['Case closed', 'Final report is ready to share with the client', 'file-check-2', 'Generate report', 'go', 'data-r="reports"'];
  return ['In verification', `${open} check${open === 1 ? '' : 's'} still open with the verification team`, 'shield-check', 'Verification desk', 'go', 'data-r="verification"'];
};
const caseStep = c => c.group === 'Documents' ? 1 : c.status === 'Batched' ? 2 : c.group === 'Verification' || c.group === 'Waiting on client' ? 3 : c.group === 'QC' ? 4 : c.status === 'Closed' ? 6 : 5;
function caseStage(c, variant = '') {
  const steps = ['Intake', 'Documents', 'Batched', 'Verification', 'QC', 'Report', 'Closed'], cur = caseStep(c);
  const paused = c.group === 'Waiting on client';
  const tone = paused ? 'hold' : c.group === 'Terminal' ? 'done' : c.pct >= 100 ? 'late' : 'live';
  const [nowT, nowS, nowI] = caseNext(c);
  return `<div class="cl-stage ${tone} ${variant}">
      <div class="cl-stage-h"><span class="cl-stage-ic">${ic(nowI)}</span><div class="grow"><small>Current stage</small><b>${nowT}</b><span>${nowS}</span></div><span class="cl-stage-n">Step ${cur + 1} of ${steps.length}</span></div>
      <ol class="cl-steps">${steps.map((l, k) => `<li class="${k < cur ? 'done' : k === cur ? 'cur' : ''}"><i>${k < cur ? ic('check', 'sm') : ''}</i><span>${l}</span></li>`).join('')}</ol>
     </div>`;
}
VIEWS.candidate = () => {
  const c = CANDS.find(x => x.id === S.cand) || CANDS.find(x => x.group === 'Verification') || CANDS[0]; S.cand = c.id;
  const cl = clientBy(c.client) || { name: c.client };
  let t = S.tab.case || 'overview'; if (t === 'activity') t = S.tab.case = 'consent'; if (t === 'docs') t = S.tab.case = 'forms'; // documents now sit inside each check // consent + activity share one tab
  const none = (h, p, i) => () => `<section class="cf-card">${empty(h, p, i)}</section>`;   // new cases have no data here yet
  const body = { overview: caseOverview, forms: caseForms, employment: c.nw ? none('No employment history yet', 'It appears here after the candidate’s documents are entered.', 'briefcase') : caseEmployment, resume: c.nw ? none('No resume yet', 'It appears here after the candidate uploads one.', 'file-text') : caseResume, comms: caseComms, consent: caseConsent }[t](c);
  const [nowT, nowS, , nxL, nxA, nxD] = caseNext(c);
  const cur = caseStep(c), pct = Math.round(c.done / c.total * 100);
  const result = { G: 'Clear', A: 'Needs review', R: 'Adverse', N: 'In progress' }[c.result];
  const steps = ['Intake', 'Documents', 'Batched', 'Verification', 'QC', 'Report', 'Closed'];
  const ptone = c.group === 'Waiting on client' ? 'warn' : c.group === 'Terminal' ? 'ok' : c.pct >= 100 ? 'bad' : 'info';
  const pan = c.nw ? '—' : `<span class="mono" id="panV">${c.pan.slice(0, 2)}XXXX${c.pan.slice(-4)}</span> <button class="cf-link" data-act="unmask" data-v="${c.pan}">Show</button>`;
  const consent = c.consent === 'Pending' ? tchip('Pending', 'warn') : c.consent === 'Withdrawn' ? tchip('Withdrawn', 'bad') : tchip('Signed', 'ok');
  const qa = [['send', ivSendL(ivGet(c)), 'ivSend', `data-id="${c.id}"`], ['phone-call', 'Log call', 'logCall', ''], ['copy', 'Copy invitation link', 'ivCopy', `data-id="${c.id}"`]];
  AFTER.push(cfBind);
  return `<div class="cf">
  <header class="cf-head">
   <div class="cf-top">
    <div class="cf-id">${av(c.name)}<div class="cf-idt">
     <div class="cf-nm"><h1>${esc(c.name)}</h1>${chip(c.status)}${c.priority === 'Urgent' && c.group !== 'Terminal' ? '<span class="cf-flag">Urgent</span>' : ''}</div>
     <p class="cf-meta"><span class="mono">${c.id}</span><span>${esc(cl.name)}</span><span>${esc(pkgL(c))}</span><span>${c.batchId ? `<a data-act="openBatch" data-id="${c.batchId}" href="#">${c.batchId}</a>` : 'Not batched yet'}</span></p>
    </div></div>
    <div class="cf-acts">
     <div class="cf-tb" role="toolbar" aria-label="Case actions">${[...qa, ['pencil', 'Edit', 'caseEdit', ''], ['download', 'Download', 'caseDownload', ''], ['ellipsis', 'More actions', 'caseMore', '']].map(([i, l, a, d], k) => `${k === 3 ? '<span class="cf-tb-sep" aria-hidden="true"></span>' : ''}<button class="cf-tb-b" data-act="${a}" ${d} title="${l}" aria-label="${l}">${ic(i, 'sm')}</button>`).join('')}</div>
     ${btn(nxL, { c: 'sm primary', ic: 'arrow-right', act: nxA, data: nxD })}
    </div>
   </div>
   <div class="cf-track">
    <div class="cf-track-h"><p><b>${nowT}</b><span>${nowS}</span></p><span class="cf-step-n">Step <b>${cur + 1}</b> of ${steps.length}</span></div>
    <ol class="cf-steps" aria-label="Case stage">${steps.map((l, k) => `<li class="${k < cur ? 'done' : k === cur ? 'cur' : ''}" ${k === cur ? 'aria-current="step"' : ''}><i></i><span>${l}</span></li>`).join('')}</ol>
   </div>
   <dl class="cf-facts">
    <div><dt>Checks</dt><dd class="cf-ck"><span class="sring sm ${ptone}" style="--p:${pct}" role="img" aria-label="${pct}% of checks complete"><b>${pct}</b></span><span><b>${c.done} of ${c.total}</b><small>complete</small></span></dd></div>
    <div><dt>TAT used</dt><dd>${clTat(c)}</dd></div>
    <div><dt>Due</dt><dd>${clDue(c)}</dd></div>
    <div><dt>Result</dt><dd><span class="cv-res">${gar(c.result)}<b>${result}</b></span></dd></div>
    <div><dt>Case manager</dt><dd class="cf-own">${av(c.exec, 'sm')}<span><b>${esc(c.exec)}</b><small>Verifier</small></span></dd></div>
   </dl>
   <details class="cf-more" ${S.cfMore ? 'open' : ''}>
    <summary><span class="cf-more-l">Candidate details</span><span class="cf-peek">${c.mobile} · ${esc(c.email)} · ${esc(c.city)}</span><span class="cf-chev">${ic('chevron-down', 'sm')}</span></summary>
    <div class="cf-more-b">
     <section><h4>Contact</h4>${cfKv([['Mobile', c.mobile], ['Email', esc(c.email)], ['City', esc(c.city)]])}</section>
     <section><h4>Identity</h4>${cfKv([['Date of birth', c.dob], ["Father's name", esc(c.father)], ['PAN', pan], ['Aadhaar', `<span class="mono">${c.aad}</span>`], ['Experience', c.exp]])}</section>
     <section><h4>Case</h4>${cfKv([['Client', esc(cl.name)], ['Package', esc(c.pkg)], ['Source', esc(c.source)], ['Created', fmtD(c.created)], ['Consent', consent]])}</section>
     <section><h4>Team</h4><div class="cf-team">${[[c.de, 'Data entry'], [c.exec, 'Verifier'], ['Vignesh Murali', 'QC']].map(([n, r]) => `<div>${av(n, 'sm')}<span><b>${esc(n)}</b><small>${r}</small></span></div>`).join('')}</div></section>
    </div>
   </details>
  </header>
  ${tabs([['overview', `${ic('layout-dashboard', 'sm')}Overview`, c.total - c.done || null], ['forms', `${ic('list-checks', 'sm')}Checks`], ['employment', `${ic('briefcase', 'sm')}Employment`], ['resume', `${ic('file-check-2', 'sm')}Resume`], ['comms', `${ic('phone-call', 'sm')}Calls & messages`, c.nw ? null : 7], ['consent', `${ic('shield-check', 'sm')}Consent & activity`]], t, 'case', 'cf-tabs')}
  <div class="cf-body">${body}</div>
 </div>`;
};
/* ---- case file · shared building blocks (styles: "CANDIDATE CASE FILE" in global.css) ---- */
const cfKv = rows => `<dl class="cf-kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
const cfSec = (title, body, o = {}) => `<section class="cf-card ${o.cls || ''}">${title ? `<div class="cf-ch"><div><h3>${title}</h3>${o.sub ? `<p>${o.sub}</p>` : ''}</div>${o.act ? `<div class="cf-ch-a">${o.act}</div>` : ''}</div>` : ''}<div class="cf-cb ${o.flush ? 'flush' : ''}">${body}</div>${o.foot ? `<div class="cf-cf">${o.foot}</div>` : ''}</section>`;
const cfBadge = (t, tone = '') => `<span class="cf-badge ${tone}">${esc(t)}</span>`;
const cfStat = (l, v, tone = '', s = '') => `<div class="cf-stat ${tone}"><small>${l}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
const cfSearch = (ph, scope) => `<label class="cf-search">${ic('search', 'sm')}<input type="search" placeholder="${ph}" aria-label="${ph}" data-cfq="${scope}"></label>`;
const cfPager = (n, of) => `<div class="cf-pager"><span>Showing <b>${n ? 1 : 0}–${n}</b> of <b>${of}</b></span><div><button class="btn xs icon ghost" disabled aria-label="Previous page">${ic('chevron-left', 'sm')}</button><button class="btn xs icon ghost" ${n >= of ? 'disabled' : ''} aria-label="Next page">${ic('chevron-right', 'sm')}</button></div></div>`;
const cfNone = (t, s, show) => `<div class="cf-none" ${show ? '' : 'hidden'}>${empty(t, s, 'search')}</div>`;
// live search: rows carry data-q, groups (.cf-grp) hide when empty, .cf-none shows when nothing matches
function cfBind() {
  $$('[data-cfq]').forEach(inp => inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase(), sc = $(`[data-cfq-scope="${inp.dataset.cfq}"]`); if (!sc) return;
    let any = 0;
    [...sc.querySelectorAll('[data-q]')].forEach(r => { const on = !q || r.dataset.q.includes(q); r.hidden = !on; any += on ? 1 : 0; });
    [...sc.querySelectorAll('.cf-grp')].forEach(g => { g.hidden = ![...g.querySelectorAll('[data-q]')].some(r => !r.hidden); });
    const none = sc.querySelector('.cf-none'); if (none) none.hidden = !!any;
  }));
  const d = $('.cf-more'); if (d) d.addEventListener('toggle', () => { S.cfMore = d.open; });
}
ACT.caseEdit = () => {
  const c = CANDS.find(x => x.id === S.cand); if (!c) return;
  modal('Edit candidate', `<div class="form-grid">${field('Full name', inp({ v: c.name, req: true }), { req: true })}${field('Candidate ID', inp({ v: c.id, ro: true }))}${field('Mobile', inp({ v: c.mobile, t: 'tel', req: true }), { req: true })}${field('Email', inp({ v: c.email, t: 'email' }))}${field('City', inp({ v: c.city }))}${field('Priority', sel(['Normal', 'Urgent'], { v: c.priority === 'Urgent' ? 'Urgent' : 'Normal' }))}</div><p class="faint tiny u-mt-3">Every change is recorded in the activity log against your user.</p>`, { sub: `${esc(c.id)} · contact and priority`, ok: 'Save changes', onOk: () => toast('Candidate details updated · logged in activity') });
};
ACT.caseDownload = el => menu(el, [{ h: 'Download' }, { l: 'Case summary (PDF)', ic: 'file-text', act: 'toastAct', data: 'data-m="Case summary PDF downloading"' }, { l: 'Interim report', ic: 'file-check-2', act: 'toastAct', data: 'data-m="Interim report generating…"' }, { l: 'All documents (ZIP)', ic: 'download', act: 'toastAct', data: 'data-m="Document bundle preparing · access logged"' }]);
// slide the raised chip from the previously selected tab to the new one
function cxTabInd() {
  const bar = $('.cx-tabs'), on = bar && bar.querySelector('button.on'), ind = bar && bar.querySelector('.cx-tab-ind');
  if (!on || !ind) return;
  const prev = S.cxInd, x = on.offsetLeft, w = on.offsetWidth;
  if (prev) { ind.classList.add('still'); ind.style.setProperty('--x', `${prev.x}px`); ind.style.setProperty('--w', `${prev.w}px`); void ind.offsetWidth; ind.classList.remove('still'); }
  requestAnimationFrame(() => { ind.style.setProperty('--x', `${x}px`); ind.style.setProperty('--w', `${w}px`); ind.classList.add('on'); });
  S.cxInd = { x, w };
  if (on.scrollIntoView && bar.scrollWidth > bar.clientWidth) on.scrollIntoView({ block: 'nearest', inline: 'center' });
}
ACT.caseMore = el => menu(el, [{ l: 'Reassign…', ic: 'shuffle', act: 'reassignOne' }, { l: 'Put on hold…', ic: 'circle-pause', act: 'holdOne' }, { l: 'Raise insufficiency…', ic: 'file-warning', act: 'raiseInsuff' }, ...ntCaseItems(), '-', { l: 'Stop all checks…', ic: 'circle-x', act: 'stopOne', danger: true }]);
const ckState = k => {
  if (stBy(k.status).g === 'Terminal') return ['Done', 'ok', `Closed ${fmtDs(dAdd(k.due, -2))}`];
  if (k.status === 'Insufficient' || k.status === 'On Hold') return ['Paused', 'pause', 'Waiting for input'];
  if (k.pct >= 100) return ['Overdue', 'bad', `${k.pct}% of TAT used`];
  if (k.pct >= 70) return ['Due soon', 'warn', `${k.pct}% of TAT used`];
  return ['On track', 'ok', `${k.pct}% of TAT used`];
};
function caseOverview(c) {
  const fin = k => stBy(k.status).g === 'Terminal';
  const todo = c.checks.filter(k => !fin(k)), done = c.checks.filter(fin);
  const row = k => { const [word, tone, sub] = ckState(k), f = fin(k);
    return `<div class="cx-row ${f ? 'fin' : ''}" data-act="checkOpen" data-id="${k.id}">
     <span class="cx-row-ic">${ic(f ? 'check' : CHECK_IC[k.cat] || 'circle-dot', 'sm')}</span>
     <span class="cx-row-n"><b>${esc(k.label)}</b><small>${esc(k.detail || catBy(k.code).route)} · ${k.tat} days</small></span>
     <span class="cx-row-st">${esc(k.status)}</span>
     <span class="cx-row-t ${tone}"><b>${word}</b><small>${sub}</small></span>
     <span class="cx-row-o" title="Owner: ${esc(k.assignee)}">${av(k.assignee, 'sm')}<span>${esc(k.assignee.split(' ')[0])}</span></span>
     <button class="cx-ib" data-act="checkOpen" data-id="${k.id}" aria-label="Open ${esc(k.label)}">${ic('chevron-right', 'sm')}</button>
    </div>`; };
  // several checks of the same type (e.g. Employment 1, Employment 2) collapse into one expandable row
  const RANK = { Overdue: 4, 'Due soon': 3, Paused: 2, 'On track': 1, Done: 0 };
  const groupRow = (items, open) => {
    const st = items.map(ckState).sort((x, y) => RANK[y[0]] - RANK[x[0]])[0];
    const nDone = items.filter(fin).length, allDone = nDone === items.length;
    const statuses = [...new Set(items.map(k => k.status))], owners = [...new Set(items.map(k => k.assignee))];
    const names = items.map(k => k.detail).filter(Boolean);
    const title = items[0].label.replace(/\s*\d+$/, '');
    return `<details class="cx-gacc ${allDone ? 'fin' : ''}" ${open ? 'open' : ''}>
     <summary class="cx-row ${allDone ? 'fin' : ''}">
      <span class="cx-row-ic">${ic(allDone ? 'check' : CHECK_IC[items[0].cat] || 'circle-dot', 'sm')}</span>
      <span class="cx-row-n"><b>${esc(title)} <span class="cx-gcount">${items.length}</span></b><small>${esc(names.join(' · ') || `${items.length} checks`)}</small></span>
      <span class="cx-row-st">${statuses.length === 1 ? esc(statuses[0]) : `${statuses.length} statuses`}</span>
      <span class="cx-row-t ${allDone ? 'ok' : st[1]}"><b>${allDone ? 'Done' : st[0]}</b><small>${nDone} of ${items.length} done</small></span>
      <span class="cx-row-o" title="Owner: ${esc(owners.join(', '))}">${owners.length === 1 ? `${av(owners[0], 'sm')}<span>${esc(owners[0].split(' ')[0])}</span>` : `<span class="av-stack">${owners.map(o => av(o, 'sm')).join('')}</span>`}</span>
      <span class="cx-ib cx-gchev" aria-hidden="true">${ic('chevron-down', 'sm')}</span>
     </summary>
     <div class="cx-gsub">${items.map(row).join('')}</div>
    </details>`;
  };
  const build = list => {
    const out = [], seen = new Set();
    list.forEach(k => {
      const same = c.checks.filter(x => x.code === k.code);
      if (same.length < 2) { out.push(row(k)); return; }
      if (seen.has(k.code)) return; seen.add(k.code);
      out.push(groupRow(same, false));
    });
    return out;
  };
  // a group sits under "To do" while any of its checks is still open
  const groupOpen = code => c.checks.some(x => x.code === code && !fin(x));
  const todoList = c.checks.filter(k => !fin(k) || (c.checks.filter(x => x.code === k.code).length > 1 && groupOpen(k.code)));
  const doneList = c.checks.filter(k => fin(k) && !(c.checks.filter(x => x.code === k.code).length > 1 && groupOpen(k.code)));
  const todoRows = build(todoList), doneRows = build(doneList);
  return `${ivCard(c)}<div class="cx-ckh"><div><h3>Verification checks</h3><p>${done.length} of ${c.total} done</p></div>${btn('Add check', { c: 'sm', ic: 'plus' })}</div>
  <div class="cx-listcard">
   ${todoRows.length ? `<div class="cx-grp"><span>To do</span><em>${todo.length}</em></div>${todoRows.join('')}` : ''}
   ${doneRows.length ? `<div class="cx-grp"><span>Done</span><em>${done.length}</em></div>${doneRows.join('')}` : ''}
  </div>`;
}
ACT.unmask = el => reasonDlg('Unmask identifier', 'Identifiers are masked by default. Every unmask is logged against your user with the reason.', 'Unmask for 60 s', () => { const s = $('#panV'); if (s) { s.textContent = el.dataset.v; setTimeout(() => { const x = $('#panV'); if (x) x.textContent = el.dataset.v.slice(0, 2) + 'XXXX' + el.dataset.v.slice(-4); }, 60000); } toast('Identifier unmasked · logged in audit', 'warn'); });
ACT.checkOpen = el => { const k = CANDS.flatMap(c => c.checks).find(x => x.id === el.dataset.id), t = k && catBy(k.code).teams[0]; if (t) { S.tab.vteam = t; S.vt = k.id; } go(t ? 'vf-' + t : 'verification'); };
ACT.logCall = () => modal('Log call outcome', `<div class="callout u-mb-14px">${ic('mic')}<div>Calls are placed through TeleCMI and recorded automatically.</div></div><div class="form-grid">${field('Call', sel(['Day 1 — DE call', 'Day 2 — DE call', 'Day 3 — final DE call']))}${field('Outcome', sel(['Answered — will upload today', 'Answered — needs help', 'No answer', 'Switched off', 'Wrong number', 'Refused']), { req: true })}${field('Follow-up', sel(['WhatsApp reminder', 'AI reminder call', 'None']))}${field('Next call', inp({ t: 'datetime-local' }))}</div><div style="height:12px"></div>${field('Internal remark (not visible to candidate)', ta({ ph: 'Notes for the team' }))}`, { ok: 'Save call log', onOk: () => toast('Call logged · recording attached') });
/* ---- Documents ---- */
// name, tagged check, category, file, size KB, uploaded (days ago), status, tone, sensitive
const CF_DOCS = c => c.nw ? ivGet(c).files.map(l => [l, '—', 'Other', 'Uploaded by the candidate', 0, 0, 'Received', 'info']) : [
  ['Resume', 'Resume', 'Other', `${c.first.toLowerCase()}_resume.pdf`, 182, 8, 'Verified', 'ok'],
  ['PAN card', 'PAN', 'Identity', 'pan_card.jpg', 412, 8, 'Verified', 'ok'],
  ['Aadhaar (masked)', 'Aadhaar', 'Identity', 'aadhaar_masked.pdf', 356, 7, 'Received', 'info', true],
  ['Relieving letter – employer 1', 'Employment 1', 'Employment', 'relieving_letter.pdf', 228, 6, 'Received', 'info'],
  ['Payslips (Jul–Sep)', 'Employment 1', 'Employment', 'payslips_jul_sep.pdf', 640, 3, 'Clarification Required', 'warn'],
  ['Experience letter – employer 2', 'Employment 2', 'Employment', 'experience_letter.jpg', 1210, 4, 'Rejected / Resubmission', 'bad'],
  ['Degree certificate', 'Education – UG', 'Education', '', 0, 0, 'Pending', ''],
  ['Utility bill', 'Address', 'Address', 'electricity_bill.pdf', 298, 6, 'Verified', 'ok'],
  ['Gap declaration', 'Gap', 'Other', 'gap_declaration.pdf', 96, 5, 'Waived', 'pause'],
];
const cfDocGrp = d => d[7] === 'bad' || d[7] === 'warn' ? 'Needs action' : d[7] === 'info' ? 'To review' : d[7] === '' ? 'Pending' : 'Verified';
SEG_HANDLERS.cfdoc = () => rerender();
/* documents live inside each check (Checks tab) — tag → check code → that check's form */
const CF_DOC_CODE = { PAN: 'PAN', Aadhaar: 'AAD', 'Employment 1': 'EMP', 'Employment 2': 'EMP', 'Education – UG': 'EDUUG', Address: 'ADDRP', Gap: 'GAP', Resume: 'CV' };
const cfDocKb = v => v >= 1024 ? `${(v / 1024).toFixed(1)} MB` : `${v} KB`;
/* docs for one form (its check codes), and the case's docs that belong to none of its forms */
const cfDocsFor = (c, t) => CF_DOCS(c).filter(d => t.services.includes(CF_DOC_CODE[d[1]]));
const cfDocsOther = (c, tpls) => CF_DOCS(c).filter(d => !tpls.some(t => t.services.includes(CF_DOC_CODE[d[1]])));
function cfDocRow(c, [nm, ck, , file, size, ago, st, tone, sens]) {
  const has = !!file, ext = has ? file.split('.').pop() : '';
  return `<li class="cf-doc ${has ? '' : 'missing'}">
     <div class="cf-doc-top"><span class="cf-file ${has ? ext : 'none'}">${ic(sens ? 'lock' : has ? 'file-text' : 'file-plus-2', 'sm')}${has ? `<small>${ext}</small>` : ''}</span>${cfBadge(st, tone)}</div>
     <div class="cf-doc-n"><b title="${esc(nm)}">${esc(nm)}</b><small>${has ? `${esc(file)} · ${cfDocKb(size)} · ${fmtDs(dAdd(TODAY, -ago))}` : 'Not uploaded · reminders active'}</small>${sens ? '<em class="cf-sens">' + ic('lock', 'sm') + 'Sensitive · access logged</em>' : ''}</div>
     <div class="cf-doc-a">${has ? `<button class="btn xs ghost" data-act="${sens ? 'sensDoc' : 'docPreview'}" data-n="${esc(nm)}" aria-label="Preview ${esc(nm)}">${ic('eye', 'sm')}Preview</button><button class="btn xs ghost" data-act="docReview" data-n="${esc(nm)}" aria-label="Review ${esc(nm)}">${ic('clipboard-check', 'sm')}Review</button>` : `<button class="btn xs" data-act="toastAct" data-m="Reminder sent for ${esc(nm)}">${ic('send', 'sm')}Send reminder</button><button class="btn xs ghost" data-act="fakeUpload">${ic('upload', 'sm')}Upload</button>`}</div>
    </li>`;
}
ACT.sensDoc = el => reasonDlg('Open sensitive document', `${esc(el.dataset.n)} is a sensitive document class. Your access will be logged.`, 'Open document', () => ACT.docPreview(el), { label: 'Purpose of access' });
ACT.docReview = el => modal(`Review · ${esc(el.dataset.n)}`, `<div class="grid g2"><div class="report-paper" style="min-height:240px"><div class="wm">PREVIEW</div><b>${esc(el.dataset.n)}</b><p style="margin-top:8px;color:#6B6B76">Scanned page 1 of 2</p></div><div class="col">${field('Legibility', seg(['Clear', 'Partly legible', 'Illegible'], 'Clear', 'leg'))}${field('Decision', sel(['Accept (Received → Verified by QC)', 'Reject — resubmission required', 'Clarification required', 'Waive (client approved)']), { req: true })}${field('Reason code', sel(['—', 'Illegible scan', 'Expired document', 'Name mismatch', 'Wrong document', 'Suspected tampering']))}${field('Message to candidate', ta({ ph: 'Shown to the candidate. Internal remarks are kept separately.' }))}</div></div>`, { size: 'lg', ok: 'Save review', onOk: () => toast('Document review saved') });

/* ---- Employment ---- */
function caseEmployment(c) {
  const emps = c.checks.filter(k => k.code === 'EMP');
  if (!emps.length) return cfSec('', `<div class="emp-empty">${empty('No employment checks', `The ${esc(pkgL(c))} for this candidate does not include employment verification.`, 'briefcase')}</div>`);
  const periods = [['Jul 2019', 'Apr 2024', '12 Jul 2019', '28 Feb 2024', '15 Apr 2024'], ['Jul 2024', 'Present', '01 Jul 2024', '—', '—'], ['Jun 2016', 'Jun 2019', '06 Jun 2016', '30 Jun 2019', '30 Jun 2019']];
  const names = emps.map((k, i) => k.detail || `Employer ${i + 1}`);
  const recs = emps.map((k, i) => {
    const name = names[i], p = periods[i] || periods[0], fin = stBy(k.status).g === 'Terminal';
    const rows = i === 0
      ? [['Employer name', name, `${name} (EPFO est. TNMAS00${12345 + i})`, 'Match', ''], ['Date of joining', p[2], p[2], 'Match', ''], ['Date of exit', p[3], p[4], '47 days difference (> 30)', 'flag'], ['Designation', 'Senior Software Engineer', 'Software Engineer', 'Material level difference', 'flag-w'], ['Department', 'Cloud Engineering', 'Cloud Infra', 'Informational', ''], ['Reason for leaving', 'Better opportunity', 'Resigned', 'Match', ''], ['Rehire eligible', '—', 'Yes', 'OK', ''], ['Last salary (CTC)', '₹14.2 L', '₹12.6 L', 'Variance 12.7% (> 10%)', 'flag']]
      : [['Employer name', name, fin ? `${name} (verified by HR)` : 'Awaiting HR response', fin ? 'Match' : 'Pending', fin ? '' : 'wait'], ['Date of joining', p[2], fin ? p[2] : '—', fin ? 'Match' : 'Pending', fin ? '' : 'wait'], ['Date of exit', p[3], fin ? p[4] : '—', fin ? 'Match' : 'Pending', fin ? '' : 'wait'], ['Designation', 'Senior Engineer', fin ? 'Senior Engineer' : '—', fin ? 'Match' : 'Pending', fin ? '' : 'wait'], ['Last salary (CTC)', '₹18.0 L', fin ? '₹17.6 L' : '—', fin ? 'Variance 2.2% (OK)' : 'Pending', fin ? '' : 'wait']];
    const flags = rows.filter(r => r[4] === 'flag' || r[4] === 'flag-w').length, waiting = rows.some(r => r[4] === 'wait');
    return { k, i, name, p, fin, rows, flags, tone: flags ? 'bad' : waiting ? 'warn' : 'ok', sum: flags ? `${flags} discrepanc${flags > 1 ? 'ies' : 'y'}` : waiting ? 'Awaiting HR' : 'All match', role: i === 0 ? 'Senior Software Engineer' : 'Senior Engineer' };
  });
  /* tenure: joining → exit (verified exit when HR has confirmed it, else declared; "Present" = today) */
  const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const pd = t => { const m = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(String(t).trim()); return m && m[2] in MON ? new Date(+m[3], MON[m[2]], +m[1]) : null; };
  const span = r => { const a = pd(r.p[2]), b = r.p[1] === 'Present' ? TODAY : pd(r.p[4]) || pd(r.p[3]); return a && b && b > a ? [a, b] : null; };
  const mons = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
  const dur = m => { const y = Math.floor(m / 12), mo = m % 12; return [y ? `${y} yr${y > 1 ? 's' : ''}` : '', mo ? `${mo} mo${mo > 1 ? 's' : ''}` : ''].filter(Boolean).join(' ') || '< 1 mo'; };
  recs.forEach(r => { const x = span(r); r.mons = x ? mons(x[0], x[1]) : null; });
  // overall: merge overlapping stints so concurrent jobs are not double-counted
  const ivs = recs.map(span).filter(Boolean).sort((x, y) => x[0] - y[0]).reduce((a, x) => { const l = a[a.length - 1]; if (l && x[0] <= l[1]) { if (x[1] > l[1]) l[1] = x[1]; } else a.push([x[0], x[1]]); return a; }, []);
  const totalM = ivs.reduce((a, [x, y]) => a + mons(x, y), 0);
  const out = r => r[4] === 'flag' ? ['bad', 'triangle-alert'] : r[4] === 'flag-w' ? ['warn', 'triangle-alert'] : r[4] === 'wait' ? ['wait', 'clock'] : ['ok', 'check'];
  const empNode = r => `<li class="cf-tl-i ${r.tone}">
    <span class="cf-tl-dot">${ic('briefcase', 'sm')}</span>
    <details class="cf-emp" ${r.i === 0 ? 'open' : ''}>
     <summary>
      <span class="cf-emp-t"><small>Employment ${r.i + 1} · ${r.p[0]} – ${r.p[1]}${r.mons != null ? `<em class="cf-dur" title="Time with this employer">${ic('clock', 'sm')}${dur(r.mons)}</em>` : ''}</small><b>${esc(r.name)}</b><span>${r.role} · TAT ${r.k.tat} days · ${esc(r.k.assignee)}</span></span>
      <span class="cf-emp-s">${chip(r.k.status)}${cfBadge(r.sum, r.tone)}</span>
      <span class="cf-chev">${ic('chevron-down', 'sm')}</span>
     </summary>
     <div class="cf-emp-b">
      <div class="cf-cmp" role="table" aria-label="Declared vs verified · ${esc(r.name)}">
       <div class="cf-cmp-r h" role="row"><span role="columnheader">Data point</span><span role="columnheader">Declared</span><span role="columnheader">Verified (HR / EPFO)</span><span role="columnheader">Outcome</span></div>
       ${r.rows.map(x => { const [tn, oi] = out(x); return `<div class="cf-cmp-r ${x[4]}" role="row"><span class="k" role="cell">${x[0]}</span><span role="cell" data-l="Declared">${esc(x[1])}</span><span role="cell" data-l="Verified">${esc(x[2])}</span><span role="cell" data-l="Outcome"><span class="cf-out ${tn}">${ic(oi, 'sm')}${x[3]}</span></span></div>`; }).join('')}
      </div>
      ${cfKv(r.fin || r.i === 0 ? [['Verifier', r.i === 0 ? 'Kavitha R, HR Ops Manager' : 'HR Shared Services'], ['Response date', fmtD(dAdd(r.k.due, -3))], ['Attempts', `${r.k.attempts + 1} of 3${r.i === 0 ? ' · EPFO alt. source ✓' : ''}`], ['Owner', esc(r.k.assignee)]] : [['Request sent', fmtD(dAdd(TODAY, -2))], ['Follow-up', 'Reminder in 1 day'], ['Attempts', `${r.k.attempts + 1} of 3`], ['Owner', esc(r.k.assignee)]]).replace('cf-kv', 'cf-kv cf-kv4')}
     </div>
    </details>
   </li>`;
  const gapNode = (days, from, to, why, proof, opts, v) => `<li class="cf-tl-i gap ${v === 'Justified' ? 'ok' : 'warn'}">
    <span class="cf-tl-dot">${ic('hourglass', 'sm')}</span>
    <div class="cf-gap"><div class="cf-gap-t"><b>Gap · ${days} days</b><small>${from} → ${to}</small></div>
     <span class="cf-gap-x" data-l="Explanation">${why}</span><span class="cf-gap-x" data-l="Proof">${proof}</span>
     <label class="cf-gap-o"><span>Outcome</span>${sel(opts, { v, c: 'sm' })}</label></div>
   </li>`;
  const nodes = [];
  for (let i = recs.length - 1; i >= 0; i--) {
    nodes.push(empNode(recs[i]));
    if (i === 1) nodes.push(gapNode(96, esc(names[0]), esc(names[1]), 'Notice + relocation', tchip('Pending', 'warn'), ['Pending', 'Justified', 'Unjustified', 'Unable to Verify'], 'Pending'));
  }
  nodes.push(gapNode('1,142', 'Graduation (May 2016)', esc(names[0]), 'Civil services preparation', tchip('Coaching receipt', 'info'), ['Justified', 'Unjustified', 'Unable to Verify'], 'Justified'));
  nodes.push(`<li class="cf-tl-i edu ok"><span class="cf-tl-dot">${ic('graduation-cap', 'sm')}</span><div class="cf-gap"><div class="cf-gap-t"><b>Graduation · B.E. Computer Science</b><small>2012 – May 2016 · Anna University</small></div></div></li>`);
  const flags = recs.reduce((a, r) => a + r.flags, 0), ver = recs.filter(r => r.fin).length;
  return `<div class="cf-stack">
   <div class="cf-sum">
    ${cfStat('Employers', recs.length, '', 'Declared by candidate')}
    ${cfStat('Verified', `${ver}<i>/${recs.length}</i>`, 'ok', 'Closed with HR / EPFO')}
    ${cfStat('Discrepancies', flags, flags ? 'bad' : 'ok', flags ? 'Against declared data' : 'None found')}
    ${cfStat('Gaps > 90 days', names[1] ? 2 : 1, 'warn', 'One gap check each')}
   </div>
   ${cfSec('Employment history', `<ol class="cf-tl">${nodes.join('')}</ol>`, { sub: 'Latest first · open a record to compare declared and verified details', act: ivs.length ? `<span class="cf-exp" title="Sum of all employment periods, overlaps counted once">${ic('briefcase', 'sm')}<span>Overall experience</span><b>${dur(totalM)}</b></span>` : '' })}
   <div class="callout bad cf-note">${ic('shield-alert')}<div><b>Adverse results never auto-clear.</b><p>Terminated / absconding or rehire "No" goes to Manager review and needs exception approval.</p></div></div>
  </div>`;
}

/* ---- Resume ---- */
function caseResume(c) {
  const f = [['Name', c.name, c.name, 'ok'], ['Mobile', c.mobile, c.mobile, 'ok'], ['Total experience', c.exp, '5.8 yrs', 'warn'], ['Employer 1', 'Wipro Ltd (2019–2024)', 'Wipro Technologies (Jul 2019 – Apr 2024)', 'ok'], ['Employer 2', 'Freshworks (2024–)', 'Freshworks Inc (Jul 2024 – Present)', 'ok'], ['Education', 'B.E. CSE, Anna University, 2016', 'B.E. Computer Science, Anna Univ., 2016', 'ok'], ['Certifications', '—', 'AWS SAA (2022), CKA (2023)', 'info'], ['Detected gaps', '—', '2 gaps > 90 days', 'warn']];
  const pg = S.cfResPg || 1, file = `${c.first.toLowerCase()}_resume.pdf`, rev = f.filter(r => r[3] === 'warn').length;
  const job = (t, d, p) => `<div class="cf-pe"><b>${t}</b><span>${d}</span></div><p>${p}</p>`;
  const page = pg === 1
    ? `<header><h2>${esc(c.name)}</h2><p>${c.mobile} · ${esc(c.email)} · ${esc(c.city)}</p></header>
       <h5>Profile</h5><p>Software engineer with ${c.exp} of experience building and running cloud services in Java, Kubernetes and AWS.</p>
       <h5>Experience</h5>${job('Senior Engineer · Freshworks Inc', 'Jul 2024 – Present', 'Platform reliability for the billing services; led the move to managed Kubernetes.')}${job('Software Engineer · Wipro Technologies', 'Jul 2019 – Apr 2024', 'Built REST APIs and CI pipelines for a banking client; on-call lead for two years.')}
       <h5>Education</h5>${job('B.E. Computer Science · Anna University', '2012 – 2016', 'First class with distinction.')}`
    : `<h5>Certifications</h5>${job('AWS Solutions Architect – Associate', '2022', 'Credential ID AWS-SAA-•••• 4821')}${job('Certified Kubernetes Administrator', '2023', 'Credential ID CKA-•••• 1190')}
       <h5>Skills</h5><p>Java · Spring Boot · Kubernetes · AWS · Terraform · PostgreSQL · Grafana</p>
       <h5>Declaration</h5><p>I confirm the information above is true to the best of my knowledge.</p><p class="cf-sign">${esc(c.name)}</p>`;
  const json = esc(JSON.stringify({ name: c.name, mobile: c.mobile, email: c.email, education: [{ degree: 'B.E. CSE', institution: 'Anna University', year: 2016 }], employers: [{ name: 'Wipro Technologies', designation: 'Software Engineer', from: '2019-07', to: '2024-04' }, { name: 'Freshworks Inc', designation: 'Senior Engineer', from: '2024-07', to: null }], skills: ['Java', 'Kubernetes', 'AWS'], total_experience_years: 5.8, gaps: [{ from: '2016-06', to: '2019-06', days: 1142 }] }, null, 2));
  return `<div class="cf-split">
   <section class="cf-card cf-viewer" aria-label="Resume preview">
    <div class="cf-vbar">
     <span class="cf-vfile"><span class="cf-file pdf">${ic('file-text', 'sm')}</span><span><b>${file}</b><small>182 KB · 2 pages · uploaded ${fmtDs(dAdd(TODAY, -8))}</small></span></span>
     <div class="cf-vnav"><button class="btn xs icon ghost" data-act="cfResPg" data-v="${pg - 1}" ${pg === 1 ? 'disabled' : ''} aria-label="Previous page">${ic('chevron-left', 'sm')}</button><span>Page <b>${pg}</b> of 2</span><button class="btn xs icon ghost" data-act="cfResPg" data-v="${pg + 1}" ${pg === 2 ? 'disabled' : ''} aria-label="Next page">${ic('chevron-right', 'sm')}</button></div>
     <div class="cf-vact"><button class="btn xs icon ghost" data-act="docPreview" data-n="Resume" title="Open preview" aria-label="Open preview">${ic('external-link', 'sm')}</button><button class="btn xs icon ghost" data-act="toastAct" data-m="Printing resume…" title="Print" aria-label="Print">${ic('printer', 'sm')}</button></div>
    </div>
    <div class="cf-vstage"><article class="cf-paper">${page}<footer>Page ${pg} of 2</footer></article></div>
    <div class="cf-thumbs">${[1, 2].map(n => `<button class="${n === pg ? 'on' : ''}" data-act="cfResPg" data-v="${n}" aria-label="Go to page ${n}" ${n === pg ? 'aria-current="page"' : ''}><i></i><i></i><i></i><i></i><span>${n}</span></button>`).join('')}</div>
   </section>
   <div class="cf-stack">
    ${cfSec('Candidate summary', cfKv([['Total experience', `${c.exp} <small class="faint">(parsed 5.8 yrs)</small>`], ['Current employer', 'Freshworks Inc · Senior Engineer'], ['Education', 'B.E. Computer Science, 2016'], ['Skills', '<span class="cf-tags"><i>Java</i><i>Kubernetes</i><i>AWS</i></span>']]))}
    ${cfSec('AI parse vs declared', `<ul class="cf-parse">${f.map(r => `<li class="${r[3]}"><span class="cf-pi">${ic(r[3] === 'ok' ? 'check' : r[3] === 'warn' ? 'triangle-alert' : 'sparkles', 'sm')}</span><span class="cf-pn"><small>${r[0]}</small><b>${esc(r[2])}</b>${r[1] !== r[2] ? `<span>Declared: ${esc(r[1])}</span>` : ''}</span>${r[3] === 'warn' ? cfBadge('Review', 'warn') : r[3] === 'info' ? cfBadge('New', 'info') : ''}</li>`).join('')}</ul>`, { sub: `${rev} field${rev === 1 ? '' : 's'} to review · AI never edits declared data`, act: btn('Re-parse', { c: 'xs', ic: 'refresh-cw', act: 'toastAct', data: 'data-m="Resume queued for re-parse"' }), flush: true })}
    ${cfSec('Extracted JSON', `<pre class="mono cf-pre">${json}</pre>`, { act: `<button class="btn xs" data-act="copyJson">${ic('copy', 'sm')}Copy</button>` })}
   </div>
  </div>`;
}
ACT.cfResPg = el => { S.cfResPg = Math.min(2, Math.max(1, +el.dataset.v || 1)); rerender(); };
ACT.copyJson = () => { try { navigator.clipboard.writeText($('pre.mono').textContent); } catch (e) { } toast('JSON copied'); };

/* ---- Calls & messages ---- */
SEG_HANDLERS.cfcomm = () => rerender();
function caseComms(c) {
  const f = S.tab['seg-cfcomm'] || 'All';
  // day, type, direction, icon, tone, title, from → to, note, outcome, outcome tone, time, duration, recorded
  const L = [...(typeof emCommRows === 'function' ? emCommRows(c) : []),
    ['Today', 'msg', 'in', 'message-circle', 'ok', 'WhatsApp reply', `${esc(c.first)} → Square BGV`, '“Uploading the payslips tonight, sorry for the delay.”', 'Received', 'info', '09:12', '', false],
    ['Yesterday', 'call', 'out', 'phone-call', 'info', 'Outbound call', `${esc(c.de)} → ${esc(c.first)}`, 'Day 2 · “Will upload payslips tonight”', 'Answered', 'ok', '11:20', '2m 14s', true],
    ['Yesterday', 'msg', 'out', 'message-circle', 'ok', 'WhatsApp · template “doc_reminder_2”', `Square BGV → ${c.mobile}`, 'Delivered ✓✓ · read 11:42', 'Read', 'ok', '11:21', '', false],
    ['22 Nov', 'call', 'out', 'bot', 'accent', 'AI reminder call', `AI agent → ${esc(c.first)}`, 'Candidate confirmed availability · language: Tamil', 'Answered', 'ok', '18:05', '48s', true],
    ['22 Nov', 'call', 'in', 'phone', 'warn', 'Inbound call', `${c.mobile} → DE desk`, 'Missed · returned by DE within 10 minutes', 'Missed', 'warn', '14:37', '', false],
    ['22 Nov', 'email', 'out', 'mail', 'info', 'Email · secure upload link', `Square BGV → ${esc(c.email)}`, 'Opened 3 times · link expires 29 Nov', 'Opened', 'ok', '10:02', '', false],
    ['22 Nov', 'call', 'out', 'phone', 'bad', 'Outbound call', `${esc(c.de)} → ${esc(c.first)}`, 'Day 1 reminder call', 'No answer', 'bad', '10:00', '', false],
  ];
  if (c.nw) L.length -= 7;   // the rows above are sample history
  const type = { All: null, Calls: 'call', Messages: 'msg', Email: 'email' }[f];
  const list = type ? L.filter(x => x[1] === type) : L;
  const days = [...new Set(list.map(x => x[0]))];
  const ev = ([, ty, dir, i, tone, title, who, note, outc, otone, time, dur, rec]) => `<li class="cf-ev ${dir}" data-q="${esc((title + ' ' + who + ' ' + note + ' ' + outc).toLowerCase())}">
    <span class="cf-ev-ic ${tone}">${ic(i, 'sm')}<i class="cf-dir" title="${dir === 'in' ? 'Incoming' : 'Outgoing'}">${ic(dir === 'in' ? 'arrow-down-right' : 'arrow-up-right', 'sm')}</i></span>
    <div class="cf-ev-b">
     <div class="cf-ev-h"><b>${title}</b><span class="cf-dir-t ${dir}">${dir === 'in' ? 'Incoming' : 'Outgoing'}</span>${cfBadge(outc, otone)}<time>${time}</time></div>
     <small>${who}${dur ? ` · ${dur}` : ''}</small>
     <p>${note}</p>
     ${rec ? `<button class="btn xs" data-act="toastAct" data-m="Playing recording…">${ic('circle-play', 'sm')}Play recording</button>` : ''}
    </div>
   </li>`;
  const cad = [['Day 1', ['DE call — no answer', 'AI reminder call — answered', 'Promised upload by evening'], 'done'], ['Day 2', ['DE call — answered', 'WhatsApp reminder sent', '2 of 4 documents uploaded'], 'done'], ['Day 3', ['Final DE call due 17:30', 'If no response → Insufficient', 'CRT informs client'], 'now']];
  return `<div class="cf-split">
   <div class="cf-stack">
    ${c.nw ? '' : cfSec('3-day call cadence', `<ol class="cf-cad">${cad.map(([d, items, st]) => `<li class="${st}"><div class="cf-cad-h"><i>${ic(st === 'done' ? 'check' : 'clock', 'sm')}</i><b>${d}</b>${st === 'done' ? cfBadge('Done', 'ok') : cfBadge('Today', 'accent')}</div><ul>${items.map(x => `<li>${x}</li>`).join('')}</ul></li>`).join('')}</ol>`, { sub: 'Data Entry · every call is recorded and its outcome logged', act: btn('Log call', { c: 'sm primary', ic: 'phone-call', act: 'logCall' }) })}
    ${cfSec('Communication history', `
     <div class="cf-tool">${cfSearch('Search calls and messages', 'comms')}${seg(['All', 'Calls', 'Messages', 'Email'], f, 'cfcomm')}</div>
     <div data-cfq-scope="comms">${days.map(d => `<div class="cf-grp"><h4>${d}</h4><ol class="cf-evs">${list.filter(x => x[0] === d).map(ev).join('')}</ol></div>`).join('')}${cfNone('Nothing here yet', 'No communication of this type has been logged.', !list.length)}</div>`, { sub: `${L.length} events · newest first`, foot: cfPager(list.length, list.length) })}
   </div>
   <div class="cf-stack">
    ${cfSec('Message candidate', `${field('Channel', seg(['WhatsApp', 'Email', 'SMS'], 'WhatsApp', 'ch'))}<div class="cf-gap10"></div>${field('Template', sel(['Document reminder', 'Resubmission required', 'Clarification request', 'Link renewal']))}<div class="cf-gap10"></div>${field('Message', ta({ v: `Hi ${c.first}, please upload your payslips for Jul–Sep using your secure link. Reply HELP for assistance. – Square BGV` }), { hint: `To ${c.mobile} · candidate-facing` })}`, { foot: `<span class="faint tiny">Sent via WhatsApp BSP</span>${btn('Send', { c: 'primary sm', ic: 'send', act: 'toastAct', data: 'data-m="Message queued via WhatsApp BSP"' })}` })}
    ${cfSec('Internal remarks', `<p class="cf-hint">${ic('lock', 'sm')}Visible to the team only — kept separate from candidate messages.</p>${ta({ ph: 'Add a remark for the team…' })}`, { foot: `<span></span>${btn('Add remark', { c: 'sm', act: 'toastAct', data: 'data-m="Remark added"' })}` })}
   </div>
  </div>`;
}

/* ---- Consent & activity ---- */
function caseConsent(c) {
  const items = [['Identity verification (PAN, Aadhaar offline)', true], ['Employment verification with past employers & EPFO', true], ['Education verification (DigiLocker / institutions)', true], ['Address verification (digital / field visit)', true], ['Court & criminal record search', true], ['Credit bureau check (CIBIL) — role specific', c.client === 'MRB' || c.client === 'CFT'], ['Drug test', false]];
  const granted = items.filter(i => i[1]).length, tone = c.consent === 'Withdrawn' ? 'bad' : c.consent === 'Pending' ? 'warn' : 'ok';
  const acts = [...ivActs(c), ...(c.nw ? [] : [['ok', 'badge-check', 'Check closed — PAN verified', 'API name-match 0.98', 'Today 14:02', 'Sneha R'], ['', 'shuffle', 'Assigned to verification', `${c.batchId || 'Batch'} allocated by CRT (FIFO, SLA risk)`, '22 Nov 16:30', 'Priya S'], ['', 'layers', 'Batch created & forwarded to CRT', 'All mandatory documents collected', '22 Nov 15:55', c.de], ['warn', 'file-warning', 'Document rejected', 'Experience letter — illegible scan · candidate asked again', '21 Nov 12:10', c.de], ['ok', 'shield-check', 'Consent granted', 'Privacy notice v2.1 · OTP verified', '20 Nov 10:14', 'Candidate'], ['', 'user-plus', 'Candidate created', `${esc(c.source)} · checklist ${esc(c.pkg)} · auto-assigned to ${esc(c.de)}`, fmtD(c.created), 'System']])];
  const hist = [[c.de, 'System (intake)', `${fmtDs(c.created)} → 22 Nov`, 'Auto-assign', false], ['Divya Natarajan', 'Priya S (CRT)', '22 Nov → 23 Nov', 'FIFO allocation', false], [c.exec, 'Suresh K (TL)', '23 Nov → now', 'Leave reassignment · TAT preserved', true]];
  const actSec = cfSec('Activity', `${cfSearch('Search activity', 'act')}<div data-cfq-scope="act"><ol class="cf-act">${acts.map(([t, i, b, p, tm, who]) => `<li class="${t}" data-q="${esc((b + ' ' + p + ' ' + who).toLowerCase())}"><span class="cf-act-ic">${ic(i, 'sm')}</span><div><div class="cf-act-h"><b>${b}</b><time>${tm}</time></div>${p ? `<p>${p}</p>` : ''}<span class="cf-act-u">${who === 'System' || who === 'Candidate' ? `<span class="cf-sys">${ic(who === 'System' ? 'server' : 'user', 'sm')}</span>` : av(who, 'sm')}${esc(who)}</span></div></li>`).join('')}</ol>${cfNone('No matching activity', 'Try a different search.', false)}</div>`, { sub: 'Newest first', cls: 'cf-act-card' });
  if (c.nw) { const sg = ivGet(c).app === 'Submitted'; return `<div class="cf-split wide"><div class="cf-stack">${cfSec('Consent', `<p class="cf-hint">${ic(sg ? 'circle-check' : 'clock', 'sm')}${sg ? `Signed by the candidate on ${ivDT(ivGet(c).subAt)}.` : 'The candidate gives consent when they submit the application.'}</p>`, { act: cfBadge(sg ? 'Signed' : 'Pending', sg ? 'ok' : 'warn') })}</div>${actSec}</div>`; }
  return `<div class="cf-split wide">
   <div class="cf-stack">
    <section class="cf-card cf-cons">
     <div class="cf-cons-h"><span class="cf-cons-ic ${tone}">${ic(tone === 'ok' ? 'shield-check' : tone === 'bad' ? 'user-x' : 'clock')}</span><div><small>DPDP consent</small><b>${c.consent === 'Signed' ? 'Consent signed' : `Consent ${esc(c.consent.toLowerCase())}`}</b><span>${granted} of ${items.length} items granted · 22 Nov 2026, 10:14 · OTP verified</span></div>${btn('Download artefact', { c: 'sm', ic: 'download', act: 'toastAct', data: 'data-m="Consent artefact downloaded"' })}</div>
     <dl class="cf-evid"><div><dt>Privacy notice</dt><dd>v2.1 (English)</dd></div><div><dt>Consent artefact</dt><dd>CNS-${c.id.slice(4)}-v2.1.pdf</dd></div><div><dt>Hash</dt><dd class="mono">9f2c…a71e</dd></div><div><dt>Retention</dt><dd>${esc(clientBy(c.client).retention)} after closure</dd></div></dl>
    </section>
    ${cfSec('Itemised consent', `<ul class="cf-ci">${items.map(([l, on]) => `<li class="${on ? '' : 'na'}"><span class="cf-ci-ic">${ic(on ? 'square-check-big' : 'circle', 'sm')}</span><span class="cf-ci-n"><b>${l}</b><small>${on ? 'OTP +91 •••• 2871 · IP 49.205.x.x' : 'Not in package'}</small></span><span class="cf-ci-t">${on ? '22 Nov 2026, 10:14' : '—'}</span>${cfBadge(on ? 'Granted' : 'N/A', on ? 'ok' : '')}</li>`).join('')}</ul>`, { sub: 'Mandatory before any third-party check', act: cfBadge(c.consent, tone), flush: true })}
    <section class="cf-card cf-wd"><div><b>Withdrawal & disputes</b><p>If the candidate withdraws consent, pending third-party checks stop and the client is informed. Candidates can raise a dispute or correction request.</p></div><div class="cf-wd-a">${btn('Open dispute', { c: 'sm', ic: 'scale', act: 'go', data: 'data-r="audit"' })}${btn('Record withdrawal', { c: 'sm danger-o', ic: 'user-x', act: 'withdraw' })}</div></section>
    ${cfSec('Assignment history', `<ul class="cf-asg">${hist.map(([n, by, when, why, now]) => `<li class="${now ? 'now' : ''}">${av(n, 'sm')}<span class="cf-asg-n"><b>${esc(n)}</b><small>Assigned by ${esc(by)}</small></span><span class="cf-asg-w" data-l="Period">${when}</span><span class="cf-asg-r" data-l="Reason">${why}</span>${now ? cfBadge('Current', 'info') : ''}</li>`).join('')}</ul>`, { sub: 'Closed assignments are kept, never deleted', flush: true })}
   </div>
   ${actSec}
  </div>`;
}
ACT.withdraw = () => reasonDlg('Record consent withdrawal', 'Pending third-party checks will be stopped and the client notified. This cannot be undone.', 'Record withdrawal', () => toast('Consent withdrawal recorded', 'warn'), { danger: true });

/* ================= VIEWS 2: collection, batches, allocation, verification, third-party, insufficiency ================= */
VIEWS.collection = () => {
  const docs = CANDS.filter(c => c.group === 'Documents').sort((x, y) => (y.nw ? 1 : 0) - (x.nw ? 1 : 0) || (x.nw && y.nw ? y.created - x.created : 0));
  const mode = S.tab['seg-colmode'] || 'Board';
  const cols = [['Pending Documents', 'Pending documents', 'warn'], ['Documents Received', 'Received — DE review', 'info'], ['Resubmission Required', 'Resubmission required', 'bad'], ['Ready', 'Ready to batch', 'ok']];
  const isReady = c => ivGet(c).doc === 'Ready for Data Entry', inCol = k => k === 'Ready' ? docs.filter(isReady).concat(CANDS.filter(c => c.status === 'Batched').slice(0, 2)) : docs.filter(c => !isReady(c) && (c.status === k || (k === 'Pending Documents' && c.status === 'Not Started')));
  return `${head('Document collection', 'Data Entry collects documents before batching: secure link by WhatsApp + email, structured capture, OCR tagging, and three consecutive days of recorded calls. No response after Day 3 → Insufficient.', `${seg(['Board', 'Call plan', 'List'], mode, 'colmode')}${btn('Create batch', { c: 'primary', ic: 'layers', act: 'createBatch' })}`)}
  <div class="grid g4 u-mb-gap">
   ${(() => { const up = docs.filter(c => c.status === 'Documents Received').length + 5, inDocs = docs.length + 5, waiting = inCol('Pending Documents').length, view = (v, l) => ({ act: 'segSet', data: `data-g="colmode" data-v="${v}"`, cta: { l } });
     return `${kpi({ l: 'Calls due today', v: 14, ic: 'phone-call', s: 'Day 1: 6 · Day 2: 5 · Day 3: 3', viz: { t: 'legend', items: [['D1', 6], ['D2', 5], ['D3', 3]] }, ...view('Call plan', 'Open call plan') })}
   ${kpi({ l: 'Uploads to review', v: up, ic: 'file-text', tone: 'info', s: 'Legibility + tagging', viz: { t: 'bar', v: up, max: inDocs, label: `${up} pending` }, ...view('List', 'Review uploads') })}
   ${kpi({ l: 'Ready to batch', v: 6, ic: 'layers', tone: 'ok', s: 'All mandatory docs collected', viz: { t: 'dots', n: 6, of: 6 }, act: 'createBatch', cta: { l: 'Create batch' } })}
   ${kpi({ l: 'Turning insufficient today', v: 3, ic: 'circle-pause', tone: 'warn', s: 'Day 3 final calls pending', viz: { t: 'dots', n: 3, of: Math.max(3, waiting) }, go: 'insufficiency', cta: { l: 'View cases' } })}`; })()}
  </div>
  ${mode === 'Board' ? `<div class="kanban">${cols.map(([k, l, t]) => { const items = inCol(k); return `<div class="kcol ${t}" data-col="${k}"><h4><span class="row tight"><span class="chip ${t} nodot">${items.length}</span>${l}</span>${ic('ellipsis', 'sm')}</h4>${items.slice(0, 7).map(c => { const sc = k === 'Ready' ? 100 : c.docPct, st = k === 'Resubmission Required' ? 'bad' : docTone(c, k === 'Ready'); return `<div class="kcard" draggable="true" data-id="${c.id}">
   <div class="kc-top">${av(c.name)}<div class="kc-who"><b>${esc(c.name)}</b><small>${c.id}</small></div>${ring(sc, st)}</div>
   <div class="kc-client">${ic('building-2', 'sm')}<span>${esc(clientBy(c.client).name)}</span>${c.priority === 'Urgent' ? '<span class="kc-flag">Urgent</span>' : ''}</div>
   <div class="kc-foot">${k === 'Ready' ? `<span class="kc-done">${ic('circle-check', 'sm')}All mandatory docs</span>` : `<span class="kc-day ${c.day === 3 ? 'last' : ''}"><span class="dc-dots" aria-hidden="true">${[1, 2, 3].map(n => `<i class="${n < c.day ? 'done' : n === c.day ? 'now' : ''}"></i>`).join('')}</span>Day ${c.day}/3</span>`}<div class="kc-acts"><button class="btn xs ghost icon" data-act="ivCopy" data-id="${c.id}" title="Copy invitation link" aria-label="Copy invitation link for ${esc(c.name)}">${ic('link-2', 'sm')}</button>${ivGet(c).app === 'Submitted' ? '' : `<button class="btn xs ghost icon" data-act="ivSend" data-id="${c.id}" title="${ivSendL(ivGet(c))}" aria-label="${ivSendL(ivGet(c))} to ${esc(c.name)}">${ic('send', 'sm')}</button>`}<button class="btn xs ghost icon" data-act="logCall" title="Log call" aria-label="Log call with ${esc(c.name)}">${ic('phone-call', 'sm')}</button><button class="btn xs ghost icon" data-act="openCand" data-id="${c.id}" title="Open case" aria-label="Open case for ${esc(c.name)}">${ic('external-link', 'sm')}</button></div></div></div>`; }).join('')}${items.length > 7 ? `<button class="btn sm ghost">+${items.length - 7} more</button>` : ''}</div>`; }).join('')}</div>` : mode === 'Call plan' ? callPlan(docs) : table('colList', {
    key: 'id', rows: docs, open: 'openCand', hidden: ['pct', 'consent', 'de', 'day', 'ivPct', 'ivDoc', 'ivLast'], bulk: [{ l: 'Send reminder', ic: 'message-circle', act: 'bulkRemind' }, { l: 'Reassign', ic: 'shuffle', act: 'bulkReassign' }],
    filters: [{ k: 'client', l: 'Client', opts: CLIENTS.map(c => c.code) }, { k: 'day', l: 'Call day', opts: ['1', '2', '3'] }],
    cols: [
      { k: 'name', l: 'Candidate', r: c => `<div class="cd-who">${av(c.name)}<div><b>${esc(c.name)}${c.priority === 'Urgent' ? '<span class="cd-flag">Urgent</span>' : ''}</b><small>${c.id}</small></div></div>` },
      { k: 'client', l: 'Client', r: c => `<div class="cd-client"><b>${esc((clientBy(c.client) || {}).name || c.client)}</b><small>${esc(pkgL(c))}</small></div>`, csv: c => c.client },
      { k: 'docPct', l: 'Documents', r: c => { const t = docTone(c); return `<div class="dc-docs">${ring(c.docPct, t, 'sm')}<span class="dc-txt"><span class="dc-st ${t}">${esc(c.status)}</span><small>% of documents uploaded</small></span></div>`; }, csv: c => `${c.status} · ${c.docPct}%` },
      { k: 'day', l: 'Reminder calls', r: c => `<div class="dc-day ${c.day === 3 ? 'last' : ''}"><span class="dc-dots" aria-hidden="true">${[1, 2, 3].map(n => `<i class="${n < c.day ? 'done' : n === c.day ? 'now' : ''}"></i>`).join('')}</span><span><b>Day ${c.day} of 3</b><small>${c.day === 3 ? 'Final call today' : `Next call ${c.day === 1 ? 'tomorrow' : 'in 1 day'}`}</small></span></div>`, csv: c => `Day ${c.day}` },
      { k: 'consent', l: 'Consent', r: c => { const v = c.consent === 'Pending' ? ['Pending', 'warn'] : c.consent === 'Withdrawn' ? ['Withdrawn', 'bad'] : ['Signed', 'ok']; return `<span class="dc-cons ${v[1]}">${ic(v[1] === 'ok' ? 'check' : v[1] === 'bad' ? 'x' : 'clock', 'sm')}${v[0]}</span>`; }, csv: c => c.consent },
      ...ivCols(),
      { k: 'de', l: 'Data entry', r: c => `<span class="cd-own">${av(c.de, 'sm')}<span>${esc(c.de)}</span></span>`, csv: c => c.de },
      { k: 'pct', l: 'TAT', r: c => clTat(c), csv: c => `${c.pct}%` },
      { k: 'act', l: '', sort: false, cls: 'cd-actc', r: c => `<div class="cd-acts"><button class="btn xs ghost icon" data-act="logCall" title="Log call" aria-label="Log call with ${esc(c.name)}">${ic('phone-call', 'sm')}</button><button class="btn xs ghost icon" data-act="openCand" data-id="${c.id}" title="Open case" aria-label="Open case for ${esc(c.name)}">${ic('eye', 'sm')}</button></div>` }],
  })}
  <div class="callout u-mt-gap">${ic('info')}<div>Drag cards between columns to update document status. A candidate moves to <b>Ready to batch</b> only when every mandatory document is collected — batch creation stays disabled otherwise.</div></div>`;
};
function callPlan(docs) {
  return `<div class="grid g3">${[1, 2, 3].map(d => `${card(`Day ${d}`, `<div class="list u-bleed">${docs.filter(c => c.day === d).slice(0, 6).map(c => `<div class="li"><span class="li-ic ${d === 3 ? 'bad' : 'accent'}">${ic('phone', 'sm')}</span><div class="meta"><b>${c.name}</b><small>${c.mobile} · ${c.client}</small></div><button class="btn xs primary" data-act="logCall">${ic('phone-call', 'sm')}Call</button></div>`).join('') || empty('No calls', 'Nothing due', 'phone')}</div>`, { sub: ['DE call + AI reminder call', 'DE call + WhatsApp reminder', 'Final DE call → Insufficient if no response'][d - 1] })}`).join('')}</div>`;
}
SEG_HANDLERS.colmode = () => rerender();
/* stat-card buttons that switch a page view (e.g. Document collection → Call plan) */
ACT.segSet = el => { S.tab['seg-' + el.dataset.g] = el.dataset.v; if (SEG_HANDLERS[el.dataset.g]) SEG_HANDLERS[el.dataset.g](el.dataset.v); else rerender(); window.scrollTo(0, 0); };
function bindKanban() {
  let dragId = null;
  $$('.kcard').forEach(k => { k.addEventListener('dragstart', () => { dragId = k.dataset.id; k.classList.add('dragging'); }); k.addEventListener('dragend', () => k.classList.remove('dragging')); });
  $$('.kcol').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('over'); const card = $(`.kcard[data-id="${dragId}"]`); if (!card) return; if (col.dataset.col === 'Ready' && !confirmReady(dragId)) return; col.insertBefore(card, col.querySelector('button.btn.ghost') || null); toast(`${CANDS.find(c => c.id === dragId).name} → ${col.querySelector('h4').innerText.replace(/^\d+/, '').trim()}`); });
  });
}
function confirmReady(id) { const c = CANDS.find(x => x.id === id); if (c && c.docPct < 70) { toast(`${c.name} still has mandatory documents missing — cannot mark ready`, 'bad'); return false; } return true; }
const _col = VIEWS.collection; VIEWS.collection = () => { AFTER.push(bindKanban); return _col(); };

/* ---------- BATCHES ---------- */
/* ===== Batches · folder view =====
   Folder state follows the batch lifecycle:
   draft (not forwarded) → crt (forwarded, not started) → live / warn / bad (in verification) → closed */
S.btView = (() => { try { return SQ_STORE.getItem('sq.btview') || 'table'; } catch (_) { return 'table'; } })();   // list (table) view by default
const bfState = b => b.status === 'Closed' ? ['closed', 'Closed', '']
  : !b.forwarded ? ['draft', 'Draft · not forwarded', '']
  : b.cands.every(c => c.status === 'Batched') ? ['crt', 'With CRT', '']
  : b.status === 'Breached' ? ['bad', 'Breached', 'pulse']
  : b.status === 'At risk' ? ['warn', 'At risk', 'pulse']
  : ['live', 'In verification', ''];
const bfDue = b => { if (b.status === 'Closed') return [`Done ${fmtDs(b.expected)}`, '']; const d = Math.round((b.expected - TODAY) / 864e5); return d < 0 ? [`${-d}d late`, 'bad'] : d === 0 ? ['Due today', 'warn'] : d <= 2 ? [`In ${d}d`, 'warn'] : [`In ${d} days`, '']; };
const bfSegs = b => [['done', b.done], ['qc', b.qc], ['ver', b.ver], ['hold', b.ins]].map(([k, v]) => v ? `<i class="${k}" style="flex:${v}"></i>` : '').join('');
const bfMix = b => [b.ver ? `${b.ver} verifying` : '', b.qc ? `${b.qc} in QC` : '', b.ins ? `${b.ins} on hold` : '', b.done ? `${b.done} done` : ''].filter(Boolean).join(' · ') || 'Waiting to start';
function bfFolder(b) {
  const [st, lbl, fx] = bfState(b), cl = clientBy(b.client);
  const layers = Math.min(3, Math.max(1, Math.ceil(b.n / 2)));
  const [dt, dc] = bfDue(b), risk = Math.round(b.risk), rt = st === 'closed' ? '' : risk >= 100 ? 'bad' : risk >= 70 ? 'warn' : 'ok';
  const names = b.cands.slice(0, 4).map(c => esc(c.name));
  return `<button class="bf ${st}" data-act="openBatch" data-id="${b.id}" data-q="${esc((b.id + ' ' + cl.name + ' ' + b.crt + ' ' + lbl + ' ' + b.pkg + ' ' + b.createdBy).toLowerCase())}" aria-label="${b.id} · ${esc(cl.name)} · ${lbl}">
   <span class="bf-tab"><span class="bf-logo" style="--c:${avColor(cl.name)}">${esc(b.client.slice(0, 2))}</span><span>${esc(b.client)} · ${fmtDs(b.date)}</span></span>
   <span class="bf-shell">
   ${Array.from({ length: layers }, (_, k) => `<span class="bf-paper" style="--k:${k}"></span>`).join('')}
   <span class="bf-front">
    <span class="bf-top"><span class="bf-st ${fx}">${st === 'closed' ? ic('check', 'sm') : ''}${lbl}</span><span class="bf-flags">${b.priority === 'Urgent' && st !== 'closed' ? `<span class="bt-urg" title="Urgent">${ic('zap', 'sm')}</span>` : ''}${st === 'crt' ? '<span class="bf-sticker">CRT</span>' : ''}</span></span>
    <span class="bf-name"><b class="bf-id mono">${b.id}</b><span class="bf-cl">${esc(cl.name)} · ${esc(b.pkg)}</span></span>
    <span class="bf-stats">
     <span data-tt="${b.n} candidate${b.n === 1 ? '' : 's'}|${names.join('|')}${b.n > 4 ? `|+${b.n - 4} more` : ''}"><small>Files</small><b>${b.n}</b></span>
     <span><small>Complete</small><b>${b.pct}%</b></span>
     <span class="${rt}"><small>TAT used</small><b>${st === 'closed' ? '—' : risk + '%'}</b></span>
    </span>
    <span class="bf-pg"><span class="bt-bar">${bfSegs(b)}</span><small>${st === 'crt' ? 'Waiting for allocation by CRT' : bfMix(b)}</small></span>
    <span class="bf-foot">
     <span class="bf-crt" title="CRT owner">${av(b.crt, 'sm')}<span><b>${esc(b.crt.split(' ')[0])}</b><small>by ${esc(b.createdBy.split(' ')[0])}</small></span></span>
     <span class="bf-due ${dc}">${ic('calendar', 'sm')}${dt}</span>
    </span>
   </span>
   </span>
  </button>`;
}
S.bfGroup = SQ_STORE.getItem('sq.bfgroup') || 'none';
S.bfShut = S.bfShut || {};
function bfGrid(tabs) {
  const st = TBL.batches.f.status || '', cl = S.btClient || '';
  const list = BATCHES.filter(b => (!st || b.status === st) && (!cl || b.client === cl));
  const clients = [...new Set(BATCHES.map(b => b.client))];
  AFTER.push(cfBind);
  const grid = l => `<div class="bf-grid">${l.map(bfFolder).join('')}</div>`;
  // idea 3 · filing cabinet: one drawer per client
  const cabinet = () => [...new Set(list.map(b => b.client))].map(k => {
    const l = list.filter(b => b.client === k), c = clientBy(k), shut = !!S.bfShut[k];
    const risky = l.filter(b => b.status === 'At risk' || b.status === 'Breached').length, open = l.filter(b => b.status !== 'Closed').length, files = l.reduce((a, b) => a + b.n, 0);
    return `<section class="bf-drawer cf-grp ${shut ? 'shut' : ''}">
     <button class="bf-dh" data-act="bfDrawer" data-k="${k}" aria-expanded="${!shut}"><span class="bf-logo lg" style="--c:${avColor(c.name)}">${esc(k.slice(0, 2))}</span><span class="bf-dn"><b>${esc(c.name)}</b><small>${l.length} batch${l.length === 1 ? '' : 'es'} · ${open} open · ${files} candidates</small></span>${risky ? `<span class="bt-st warn">${risky} need attention</span>` : '<span class="bt-st ok">All on track</span>'}<span class="cf-chev">${ic('chevron-down', 'sm')}</span></button>
     ${grid(l)}
    </section>`; }).join('');
  return `<div class="card bf-wrap">${tabs}
   <div class="bf-tool">${cfSearch('Search batch, client or owner', 'bf')}${sel([['', 'All clients'], ...clients.map(k => [k, clientBy(k).name])], { v: cl, c: 'sm', attr: 'data-change="btClient" aria-label="Filter by client"' })}
    <div class="seg bf-gseg" role="group" aria-label="Group folders">${[['none', 'All folders'], ['client', 'By client']].map(([k, l]) => `<button class="${S.bfGroup === k ? 'on' : ''}" data-act="bfGroup" data-v="${k}">${l}</button>`).join('')}</div>
    <span class="bf-count">${list.length} folder${list.length === 1 ? '' : 's'}</span>
    <span class="bf-legend">${[['draft', 'Draft'], ['crt', 'With CRT'], ['live', 'In verification'], ['warn', 'At risk'], ['bad', 'Breached'], ['closed', 'Closed']].map(([k, l]) => `<span class="${k}"><i></i>${l}</span>`).join('')}</span></div>
   <div class="bf-body" data-cfq-scope="bf">${list.length ? (S.bfGroup === 'client' ? cabinet() : grid(list)) : ''}${cfNone('No batches here', 'Try another status or client, or clear the search.', !list.length)}</div>
  </div>`;
}
ACT.bfGroup = el => { S.bfGroup = el.dataset.v; try { SQ_STORE.setItem('sq.bfgroup', S.bfGroup); } catch (e) { } rerender(); };
ACT.bfDrawer = el => { const k = el.dataset.k, sec = el.closest('.bf-drawer'); S.bfShut[k] = !S.bfShut[k]; sec.classList.toggle('shut', S.bfShut[k]); el.setAttribute('aria-expanded', !S.bfShut[k]); };

// idea 4 · the side panel opens the folder: header is the folder, candidates are its files
ACT.openBatch = el => {
  const b = BATCHES.find(x => x.id === el.dataset.id) || BATCHES[0], cl = clientBy(b.client);
  const [st, lbl, fx] = bfState(b), [dt, dc] = bfDue(b), risk = Math.round(b.risk);
  const rt = st === 'closed' ? '' : risk >= 100 ? 'bad' : risk >= 70 ? 'warn' : 'ok';
  const mix = [['ver', 'Verifying', b.ver], ['qc', 'In QC', b.qc], ['hold', 'On hold', b.ins], ['done', 'Done', b.done]];
  const file = (c, i) => { const fin = c.group === 'Terminal', paused = c.group === 'Waiting on client', t = fin ? 'ok' : paused ? 'pause' : c.pct >= 100 ? 'bad' : c.pct >= 70 ? 'warn' : 'ok';
    return `<li><button class="bp-file" data-act="openCand" data-id="${c.id}">
     <span class="bp-no">${i + 1}</span>
     ${av(c.name, 'sm')}
     <span class="bp-fn"><b>${esc(c.name)}</b><small>${c.id} · ${c.done}/${c.total} checks</small></span>
     ${chip(c.status)}
     <span class="bp-ft ${t}"><span><i style="width:${fin ? 100 : Math.min(100, c.pct)}%"></i></span><b>${fin ? 'Done' : paused ? 'Paused' : c.pct + '%'}</b></span>
     <span class="bp-go">${ic('chevron-right', 'sm')}</span>
    </button></li>`; };
  drawer(b.id, `<div class="bp bf ${st}">
    <section class="bp-hero">
     <span class="bp-ic">${ic(st === 'closed' ? 'circle-check' : 'folder-kanban')}</span>
     <div class="bp-who"><b>${esc(cl.name)}</b><span>${esc(b.pkg)} package · created ${fmtDs(b.date)} by ${esc(b.createdBy)}</span></div>
     <div class="bp-tags"><span class="bf-st ${fx}">${st === 'closed' ? ic('check', 'sm') : ''}${lbl}</span>${b.priority === 'Urgent' && st !== 'closed' ? `<span class="bp-tag bad">${ic('zap', 'sm')}Urgent</span>` : ''}<span class="bp-tag ${b.forwarded ? 'ok' : 'warn'}">${ic(b.forwarded ? 'send' : 'clock', 'sm')}${b.forwarded ? 'Forwarded to CRT' : 'Not forwarded'}</span></div>
    </section>
    <section class="bp-prog">
     <span class="sring ${st === 'closed' ? 'ok' : rt === 'bad' ? 'bad' : rt === 'warn' ? 'warn' : 'info'} bp-ring" style="--p:${b.pct}" role="img" aria-label="${b.pct}% complete"><b>${b.pct}<i>%</i></b></span>
     <div class="bp-pm">
      <div class="bp-pt"><b>${b.done} of ${b.n} candidate${b.n === 1 ? '' : 's'} done</b><span class="bp-due ${dc}">${ic('calendar', 'sm')}${dt}</span></div>
      <span class="bt-bar bp-bar">${bfSegs(b)}</span>
      <ul class="bp-mix">${mix.map(([k, l, v]) => `<li class="${k} ${v ? '' : 'zero'}"><i></i>${l}<b>${v}</b></li>`).join('')}</ul>
     </div>
    </section>
    <dl class="bp-facts">
     <div><dt>CRT owner</dt><dd>${av(b.crt, 'sm')}${esc(b.crt)}</dd></div>
     <div><dt>Expected completion</dt><dd>${fmtD(b.expected)}</dd></div>
     <div><dt>Highest TAT used</dt><dd class="${rt}">${st === 'closed' ? '—' : risk + '%'}</dd></div>
     <div><dt>On-time rule</dt><dd>≥ ${cl.code === 'MRB' ? 95 : 90}% in TAT</dd></div>
    </dl>
    <section class="bp-files">
     <div class="bp-fh"><b>Candidates <em>${b.n}</em></b><small>FIFO order · select to open the case</small></div>
     <ul>${b.cands.map(file).join('')}</ul>
    </section>
    <p class="bp-note">${ic('info', 'sm')}Batch TAT is the latest candidate due date. The batch closes on its own when every candidate completes or stops.</p>
   </div>`,
    { wide: true, sub: `${esc(cl.name)} · ${b.n} candidate${b.n === 1 ? '' : 's'}`, foot: `<button class="btn" data-act="toastAct" data-m="Batch ${b.id} exported">${ic('download', 'sm')}Export</button><button class="btn" data-act="createBatch">${ic('plus', 'sm')}Add candidates</button><button class="btn primary" data-act="go" data-r="allocation">${ic('git-branch-plus', 'sm')}Allocate</button>` });
};
ACT.btView = el => { S.btView = el.dataset.v; try { SQ_STORE.setItem('sq.btview', S.btView); } catch (e) { } rerender(); };
ACT.btClient = el => { S.btClient = el.value; rerender(); };

/* ===== Create batch · fill the folder ===== */
const BF_MISS = ['Degree certificate', 'Relieving letter', 'Address proof', 'Payslips'];
const bfBlocked = c => c.docPct < 70 ? BF_MISS[c.id.charCodeAt(c.id.length - 1) % BF_MISS.length] : '';
ACT.createBatch = () => {
  const pool = CANDS.filter(c => c.group === 'Documents').sort((a, b) => b.docPct - a.docPct).slice(0, 8);
  S.bf = { pick: [], shown: new Set() };
  pool.filter(c => !bfBlocked(c)).slice(0, 3).forEach(c => S.bf.pick.push(c.id));
  const row = c => { const why = bfBlocked(c);
    return `<label class="bf-cand ${why ? 'blocked' : ''}" ${why ? '' : 'draggable="true"'} data-id="${c.id}">
     <input type="checkbox" data-change="bfPick" data-id="${c.id}" ${S.bf.pick.includes(c.id) ? 'checked' : ''} ${why ? `data-blocked="${esc(why)}"` : ''}>
     ${av(c.name, 'sm')}<span class="bf-cn"><b>${esc(c.name)}</b><small>${c.id} · ${esc(c.pkg)} · ${c.docPct}% docs</small></span>
     ${why ? `<span class="bt-st bad">${esc(why)} missing</span>` : '<span class="bt-st ok">Docs complete</span>'}
     <span class="bf-grip" aria-hidden="true">${ic('ellipsis-vertical', 'sm')}</span>
    </label>`; };
  modal('Create batch', `<div class="bf-new">
    <div class="bf-l">
     <div class="form-grid">${field('Client', sel(CLIENTS.filter(c => c.status === 'Active').map(c => [c.code, c.name]), { v: 'ZTX', id: 'bClient', attr: 'data-change="batchNo"' }), { req: true })}${field('Priority', sel(['Normal', 'Urgent (Manager override)']))}${field('Expected completion', inp({ t: 'date', v: '2026-12-08' }), { full: true })}</div>
     <div class="bf-lh"><b>Ready candidates</b><small>Tick, or drag a candidate into the folder</small></div>
     <div class="bf-cands">${pool.map(row).join('')}</div>
    </div>
    <div class="bf-r">
     <div class="bf-open" id="bfFolder">
      <span class="bf-tab"><span class="mono" id="bNo">BGV-ZTX-${ymd(TODAY)}-002</span></span>
      <div class="bf-inside" id="bfFiles" aria-live="polite"></div>
      <div class="bf-lid"><b id="bfCount">0 files</b><small>Only candidates with all mandatory documents can go in</small></div>
     </div>
     <div class="bf-fwd">${sw('Forward to CRT right after creating', true, 'bfFwd')}</div>
    </div>
   </div>`, { size: 'lg', sub: 'Pack the folder with candidates whose documents are complete', foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="bfCreate" id="bfGo">${ic('check', 'sm')}Create batch</button>` });
  bfRender();
  // drag a candidate row onto the folder
  const box = $('#bfFiles');
  $$('.bf-cand[draggable]').forEach(r => r.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', r.dataset.id); e.dataTransfer.effectAllowed = 'copy'; r.classList.add('drag'); }));
  $$('.bf-cand[draggable]').forEach(r => r.addEventListener('dragend', () => r.classList.remove('drag')));
  box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('over'); });
  box.addEventListener('dragleave', () => box.classList.remove('over'));
  box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'); if (id && !S.bf.pick.includes(id)) { S.bf.pick.push(id); const cb = $(`.bf-cand input[data-id="${id}"]`); if (cb) cb.checked = true; bfRender(); } });
};
function bfRender() {
  const box = $('#bfFiles'); if (!box) return;
  const n = S.bf.pick.length;
  box.classList.toggle('empty', !n);
  box.innerHTML = n ? S.bf.pick.map(id => { const c = CANDS.find(x => x.id === id), fresh = !S.bf.shown.has(id);
    return `<div class="bf-file ${fresh ? 'in' : ''}">${av(c.name, 'sm')}<span><b>${esc(c.name)}</b><small>${c.id}</small></span><button class="bf-x" data-act="bfRemove" data-id="${id}" aria-label="Remove ${esc(c.name)}">${ic('x', 'sm')}</button></div>`; }).join('')
    : `<div class="bf-hint">${ic('folder-kanban')}<b>Empty folder</b><span>Tick candidates on the left or drag them here</span></div>`;
  S.bf.shown = new Set(S.bf.pick);
  $('#bfCount').textContent = `${n} file${n === 1 ? '' : 's'}`;
  const go = $('#bfGo'); if (go) go.disabled = !n;
}
ACT.bfPick = el => {
  const id = el.dataset.id;
  if (el.dataset.blocked) {
    el.checked = false;
    const r = el.closest('.bf-cand'); r.classList.remove('bounce'); void r.offsetWidth; r.classList.add('bounce');
    toast(`${esc(CANDS.find(c => c.id === id).name)} can't be batched yet — ${esc(el.dataset.blocked)} missing`, 'bad'); return;
  }
  S.bf.pick = el.checked ? [...S.bf.pick.filter(x => x !== id), id] : S.bf.pick.filter(x => x !== id);
  bfRender();
};
ACT.bfRemove = el => { const id = el.dataset.id; S.bf.pick = S.bf.pick.filter(x => x !== id); const cb = $(`.bf-cand input[data-id="${id}"]`); if (cb) cb.checked = false; bfRender(); };
ACT.bfCreate = () => {
  const n = S.bf.pick.length; if (!n) { toast('Add at least one candidate to the folder', 'warn'); return; }
  const no = $('#bNo').textContent, fwd = $('#bfFwd') ? $('#bfFwd').checked : true, f = $('#bfFolder'), go = $('#bfGo');
  if (go) go.disabled = true;
  const still = PREF.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  f.classList.add('closing');
  setTimeout(() => { closeAll(); toast(`Batch ${no} created with ${n} candidate${n === 1 ? '' : 's'}${fwd ? ' · forwarded to CRT' : ' · saved as draft'}`); }, still ? 0 : 1000);
};
VIEWS.batches = () => {
  if (!TBL.batches) TBL.batches = { f: {}, q: '' }; // status tabs work in both views
  const view = S.btView;
  const canCreate = ['superadmin', 'manager', 'dataentry'].includes(S.role);
  const cur = (TBL.batches && TBL.batches.f.status) || '';
  const n = s => s ? BATCHES.filter(b => b.status === s).length : BATCHES.length;
  const tone = { 'On track': 'ok', 'At risk': 'warn', Breached: 'bad', Closed: '' };
  const tabs = `<div class="bt-head"><div class="bt-tabs" role="tablist" aria-label="Filter by status">${[['', 'All batches'], ['On track', 'On track'], ['At risk', 'At risk'], ['Breached', 'Breached'], ['Closed', 'Closed']].map(([v, l]) => `<button role="tab" aria-selected="${cur === v}" class="${cur === v ? 'on' : ''} ${tone[v] || ''}" data-act="btStatus" data-v="${v}">${v ? '<i></i>' : ''}${l}<b>${n(v)}</b></button>`).join('')}</div><span class="bt-note">${ic('circle-check', 'sm')}${n('Closed') + 21} closed this month · 92% on time</span></div>`;
  const dueTxt = b => { if (b.status === 'Closed') return ['Completed', '']; const d = Math.round((b.expected - TODAY) / 864e5); return d < 0 ? [`${-d} day${d === -1 ? '' : 's'} late`, 'bad'] : d === 0 ? ['Due today', 'warn'] : d <= 2 ? [`In ${d} day${d === 1 ? '' : 's'}`, 'warn'] : [`In ${d} days`, '']; };
  const seg = (v, cls, l, b) => v ? `<i class="${cls}" style="flex:${v}" title="${v} ${l}"></i>` : '';
  const vt = `<div class="cl-view" role="group" aria-label="View">${[['folders', 'Folders', 'folder-kanban'], ['table', 'Table', 'table-2']].map(([k, l, i]) => `<button class="${view === k ? 'on' : ''}" aria-pressed="${view === k}" data-act="btView" data-v="${k}" title="${l} view">${ic(i, 'sm')}<span>${l}</span></button>`).join('')}</div>`;
  return `${head('Batches', 'Groups of candidates sent for verification together. Data Entry creates a batch once documents are complete and forwards it to CRT.', btn('Allocation', { ic: 'git-branch-plus', act: 'go', data: 'data-r="allocation"' }) + vt + (canCreate ? btn('Create batch', { c: 'primary', ic: 'plus', act: 'createBatch' }) : ''))}
  <div class="bt">
  ${view === 'folders' ? bfGrid(tabs, dueTxt) : table('batches', {
    key: 'id', rows: BATCHES, open: 'openBatch', ph: 'Search batch, client or owner…', sort: 'date', dir: -1, pre: tabs, onRefresh: btSyncTabs,
    filters: [{ k: 'client', l: 'Client', opts: CLIENTS.map(c => c.code) }, { k: 'priority', l: 'Priority', opts: ['Urgent', 'Normal'] }, { k: 'status', l: 'Status', opts: ['On track', 'At risk', 'Breached', 'Closed'] }],
    bulk: [{ l: 'Allocate', ic: 'git-branch-plus', act: 'bulkAlloc' }, { l: 'Export', ic: 'download', act: 'bulkRemind' }],
    cols: [
      { k: 'id', l: 'Batch', r: b => `<div class="bt-id"><span class="bt-ico ${tone[b.status] || 'done'}">${ic(b.status === 'Closed' ? 'circle-check' : 'layers', 'sm')}</span><span><b class="mono">${b.id}</b><small>${fmtDs(b.date)} · ${esc(b.createdBy)}</small></span></div>`, sv: b => +b.date },
      { k: 'client', l: 'Client', r: b => { const cl = clientBy(b.client); return `<div class="bt-cl"><span class="bt-logo" style="--c:${avColor(cl.name)}">${esc(b.client.slice(0, 2))}</span><span><b>${esc(cl.name)}</b><small>${esc(b.pkg)}</small></span></div>`; }, csv: b => clientBy(b.client).name },
      { k: 'pct', l: 'Progress', r: b => `<div class="bt-pg"><span class="sring sm ${b.status === 'Closed' ? 'ok' : tone[b.status] === 'bad' ? 'bad' : 'info'}" style="--p:${b.pct}" role="img" aria-label="${b.pct}% complete"><b>${b.pct}</b></span><span><b>${b.done}/${b.n} done</b><small>${[b.ver ? `${b.ver} verifying` : '', b.qc ? `${b.qc} in QC` : '', b.ins ? `<em>${b.ins} on hold</em>` : ''].filter(Boolean).join(' · ') || 'All candidates complete'}</small></span></div>`, csv: b => `${b.done}/${b.n} done · ${b.pct}%` },
      { k: 'expected', l: 'Due', r: b => { const [t, c] = dueTxt(b); return `<div class="bt-due"><span class="bt-cal ${c}"><small>${b.expected.toLocaleDateString('en-GB', { month: 'short' })}</small><b>${b.expected.getDate()}</b></span><span class="bt-rel ${c}">${t}</span></div>`; }, sv: b => +b.expected, csv: b => fmtD(b.expected) },
      { k: 'status', l: 'Status', r: b => `<div class="bt-sw"><span class="bt-st ${tone[b.status]}">${b.status}</span>${b.priority === 'Urgent' && b.status !== 'Closed' ? `<span class="bt-urg" title="Urgent">${ic('zap', 'sm')}</span>` : ''}</div>`, sv: b => ({ Breached: 0, 'At risk': 1, 'On track': 2, Closed: 3 })[b.status] },
      { k: 'crt', l: 'Owner', r: b => `<span class="bt-own">${av(b.crt, 'sm')}<span>${esc(b.crt.split(' ')[0])}</span></span>` },
      { k: 'assignedTo', l: 'Allocated to', r: b => b.kind === 'de' || b.assignedTo !== undefined ? (b.assignedTo ? `<span class="bt-own">${av(b.assignedTo, 'sm')}<span>${esc(b.assignedTo)}</span></span>` : '<span class="ba-off small">Not allocated</span>') : '<span class="faint small">—</span>', csv: b => b.assignedTo || '' },
      { k: 'cands', l: 'Candidates', r: b => `<b>${(b.cands || []).length}</b><span class="faint small"> / ${b.cases || b.n}</span>`, sv: b => (b.cands || []).length, csv: b => `${(b.cands || []).length}/${b.cases || b.n}` },
      { k: 'tatDays', l: 'TAT', r: b => b.tatDays ? `${b.tatDays} days` : '<span class="faint small">—</span>', sv: b => b.tatDays || 0, csv: b => b.tatDays || '' },
      { k: 'go', l: '', sort: false, cls: 'bt-goc', r: () => `<span class="bt-go" aria-hidden="true">${ic('arrow-right', 'sm')}</span>`, csv: () => '' }],
  })}
  </div>`;
};
// status tabs drive the table's status filter (and keep the Status dropdown in sync)
ACT.btStatus = el => { const t = TBL.batches; if (!t) return; t.f.status = el.dataset.v || ''; t.page = 1; rerender(); };
function btSyncTabs(t) {
  const v = t.f.status || '';
  $$('.bt-tabs button').forEach(b => { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  const s = $('[data-tfilter="batches"][data-k="status"]'); if (s && s.value !== v) s.value = v;
}
ACT.bulkAlloc = el => { toast(`${TBL[el.dataset.t].sel.size} batches queued for allocation`); go('allocation'); };
ACT.batchNo = el => { const n = $('#bNo'); if (n) n.textContent = `BGV-${el.value}-${ymd(TODAY)}-001`; };

/* ---------- ALLOCATION ---------- */
VIEWS.allocation = () => {
  const mode = S.tab['seg-amode'] || 'Batch-wise';
  const queue = BATCHES.filter(b => b.status !== 'Closed').slice(0, 7).map((b, i) => ({ ...b, rank: i + 1, why: b.priority === 'Urgent' ? '1 · Manager urgent override' : b.risk >= 70 ? '2 · SLA breach risk' : '3 · Creation time (FIFO)' })).sort((a, b) => a.why.localeCompare(b.why)).map((b, i) => ({ ...b, rank: i + 1 }));
  const execs = USERS.filter(u => ['Executive', 'Team Lead'].includes(u.role) && u.cap);
  const WHY = { 1: ['Urgent', 'bad', 'zap', 'Manager override'], 2: ['SLA risk', 'warn', 'siren', 'Close to breach'], 3: ['Oldest first', '', 'clock', 'FIFO by creation'] };
  const items = b => mode === 'Check-wise' ? b.n * 2 : b.n;
  const total = queue.reduce((a, b) => a + items(b), 0);
  const ust = u => u.status === 'On Leave' ? ['On leave', 'pause'] : u.load >= u.cap ? ['Full', 'bad'] : u.load / u.cap > .8 ? ['Busy', 'warn'] : ['Available', 'ok'];
  const util = Math.round(execs.reduce((a, u) => a + u.load / u.cap, 0) / (execs.length || 1) * 100);
  const free = execs.filter(u => ust(u)[1] === 'ok').length;
  const itemCell = b => mode === 'Batch-wise'
    ? `<div class="bt-cl"><span class="bt-logo" style="--c:${avColor(clientBy(b.client).name)}">${esc(b.client.slice(0, 2))}</span><span><b class="mono">${b.id}</b><small>${esc(clientBy(b.client).name)}</small></span></div>`
    : mode === 'Candidate-wise' ? `<div class="bt-cl">${av((b.cands[0] || { name: '—' }).name)}<span><b>${esc((b.cands[0] || { name: 'No candidates yet' }).name)}</b><small class="mono">${b.id}</small></span></div>`
    : `<div class="bt-cl"><span class="bt-ico">${ic('briefcase', 'sm')}</span><span><b>All Employment checks</b><small class="mono">${b.id}</small></span></div>`;
  const row = b => { const [wl, wt, wi, ws] = WHY[b.why[0]], r = Math.round(b.risk), rt = r >= 100 ? 'bad' : r >= 70 ? 'warn' : 'ok';
    return `<tr>
     <td data-l="#" class="al-rk"><span class="al-rank ${b.rank === 1 ? 'top' : ''}">${b.rank}</span></td>
     <td data-l="Item">${itemCell(b)}</td>
     <td data-l="Why first"><span class="al-why ${wt}">${ic(wi, 'sm')}<span><b>${wl}</b><small>${ws}</small></span></span></td>
     <td data-l="Items" class="al-n"><b>${items(b)}</b><small>${mode === 'Check-wise' ? 'checks' : 'candidates'}</small></td>
     <td data-l="TAT used"><div class="al-tat ${rt}"><span><i style="width:${Math.min(100, r)}%"></i></span><b>${r}%</b></div></td>
     <td data-l="Assign to" class="al-asg">${sel(execs.map(u => [u.id, `${u.name} · ${u.load}/${u.cap}`]), { c: 'sm', ph: 'Choose person', attr: `aria-label="Assign ${esc(b.id)} to"` })}</td>
     <td class="al-go">${btn('Assign', { c: 'sm primary', act: 'assignRow' })}</td>
    </tr>`; };
  const person1 = u => { const [l, t] = ust(u), p = Math.round(u.load / u.cap * 100);
    return `<li class="al-p"><span class="al-pa">${av(u.name, 'sm')}</span><span class="al-pn"><b>${esc(u.name)}</b><small>${esc(u.skill || u.role)}</small></span><span class="al-pb ${t}"><i style="width:${Math.min(100, p)}%"></i></span><span class="al-pl"><b>${u.load}</b>/${u.cap}</span><span class="bt-st ${t === 'pause' ? '' : t}">${l}</span></li>`; };
  const leave = CANDS.filter(c => c.group === 'Verification').slice(0, 5);
  return `${head('Allocation & workload', 'Assign batches to the verification team. Queue order: urgent override first, then SLA risk, then oldest first. Locked assignments prevent double work.', `${seg(['Batch-wise', 'Candidate-wise', 'Check-wise'], mode, 'amode')}${btn('Auto-assign', { c: 'primary', ic: 'sparkles', act: 'autoAssign' })}`)}
  <div class="al">
   <div class="al-sum">
    <div><small>Waiting to assign</small><b>${total}</b><span>${queue.length} ${mode === 'Batch-wise' ? 'batches' : 'groups'} in queue</span></div>
    <div class="bad"><small>Urgent</small><b>${queue.filter(b => b.why[0] === '1').length}</b><span>Manager override</span></div>
    <div class="warn"><small>SLA risk</small><b>${queue.filter(b => b.why[0] === '2').length}</b><span>Above 70% TAT</span></div>
    <div class="ok"><small>Team capacity used</small><b>${util}%</b><span>${free} of ${execs.length} people available</span></div>
   </div>
   <div class="al-grid">
    <section class="card al-q mt">
     <div class="al-h"><div><h3>Allocation queue</h3><p>Top of the list goes first · eligibility uses role, skill, client, leave and load</p></div></div>
     <div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>#</th><th>${mode === 'Batch-wise' ? 'Batch' : mode === 'Candidate-wise' ? 'Candidate' : 'Check group'}</th><th>Why first</th><th>Items</th><th>TAT used</th><th>Assign to</th><th></th></tr></thead><tbody>${queue.map(row).join('')}</tbody></table></div>
    </section>
    <section class="card al-team">
     <div class="al-h"><div><h3>Team capacity</h3><p>Open items vs limit · over the limit needs a Team Lead override</p></div></div>
     <ul class="al-ps">${execs.map(person1).join('')}</ul>
     ${execs.some(u => u.load >= u.cap) ? `<div class="al-warn">${ic('triangle-alert', 'sm')}<span>${execs.filter(u => u.load >= u.cap).map(u => esc(u.name.split(' ')[0])).join(', ')} at capacity — new work needs a TL override.</span></div>` : ''}
    </section>
   </div>
   <div class="al-grid2">
    <section class="card al-leave">
     <div class="al-h"><div><h3>Leave reassignment</h3><p>Old assignment is closed, not deleted · original TAT is kept</p></div></div>
     <div class="al-away">${av('Divya Natarajan')}<span><b>Divya Natarajan</b><small>Team Lead · on leave 24–28 Nov · 9 pending items</small></span><span class="bt-st">On leave</span></div>
     <ul class="al-items">${leave.map(c => { const t = c.pct >= 100 ? 'bad' : c.pct >= 70 ? 'warn' : 'ok'; return `<li><label><input type="checkbox" checked><span class="al-in"><b>${esc(c.name)}</b><small>${esc(c.checks[2]?.label || 'Employment 1')} · ${c.id} · due ${fmtDs(c.due)}</small></span><span class="al-tat ${t}"><span><i style="width:${Math.min(100, c.pct)}%"></i></span><b>${c.pct}%</b></span></label></li>`; }).join('')}</ul>
     <div class="form-grid al-f">${field('Reassign to', sel(['Propose backup: Suresh Kumar', 'Least-loaded: Sneha Raman (14/30)', 'Fathima Nazeer (22/30)']))}${field('Reason', inp({ v: 'Approved leave 24–28 Nov' }))}</div>
     <div class="al-foot"><span>${leave.length} items selected</span>${btn('Reassign selected', { c: 'primary', ic: 'shuffle', act: 'leaveReassign' })}</div>
    </section>
    <section class="card al-hist">
     <div class="al-h"><div><h3>Assignment history</h3><p>Every change is kept · the SLA clock never resets</p></div></div>
     <ol class="al-tl">${[['', 'shuffle', 'BGV-ZTX batch → Deepak T', 'Priya S (CRT) · FIFO · capacity OK', '15:10'], ['warn', 'key-round', 'TL override — Gokul S over capacity', 'Suresh K · field specialist needed for Kaveri drivers', '14:22'], ['pause', 'circle-pause', 'Leave reassignment · 4 items', 'Divya N → Sneha R · TAT preserved', '13:05'], ['bad', 'circle-x', 'Assignment revoked', 'Karthik R · candidate stopped by client', '11:40'], ['', 'briefcase', 'Check-wise: all Employment → Deepak T', 'Specialist routing rule', '10:12']].map(([t, i, b, p, tm]) => `<li class="${t}"><span class="al-tl-ic">${ic(i, 'sm')}</span><div><div class="al-tl-h"><b>${b}</b><time>${tm}</time></div><p>${p}</p></div></li>`).join('')}</ol>
    </section>
   </div>
  </div>`;
};
SEG_HANDLERS.amode = () => rerender();
ACT.assignRow = () => toast('Assigned · assignee notified · TAT not reset');
ACT.leaveReassign = () => reasonDlg('Confirm leave reassignment', '5 items will move. Original due dates stay unchanged.', 'Reassign 5 items', () => toast('5 items reassigned · audit recorded'));
ACT.autoAssign = () => modal('Auto-assignment proposal', `<p class="muted u-mb-3">Scored by role eligibility, skill, client familiarity, leave and current load. Review before applying.</p><div class="tbl-wrap card u-no-shadow"><table class="t"><thead><tr><th>Item</th><th>Proposed</th><th>Score</th><th>Why</th></tr></thead><tbody>${[['BGV-MRB · 5 candidates', 'Deepak Thangaraj', 92, 'Employment skill · MRB familiarity'], ['BGV-KVL · Address ×5', 'Gokul Senthil', 61, 'Field skill — over capacity (TL override)'], ['BGV-ORH · Education ×4', 'Fathima Nazeer', 88, 'Education skill'], ['BGV-CFT · ID & court ×6', 'Sneha Raman', 95, 'Least loaded']].map(r => `<tr><td>${r[0]}</td><td>${person(r[1])}</td><td><span class="score" style="background:${r[2] > 80 ? 'var(--ok-soft);color:var(--ok)' : 'var(--warn-soft);color:var(--warn)'}">${r[2]}</span></td><td class="small">${r[3]}</td></tr>`).join('')}</tbody></table></div>`, { size: 'lg', ok: 'Apply 4 assignments', onOk: () => toast('4 assignments applied · notifications sent') });

/* ---------- VERIFICATION DESK ---------- */
/* one queue per verification team, built from the open checks of live cases */
S.vt = '';
const vType = k => k.code === 'EMP' ? (k.status === 'QC Rejected' ? 'EMP2' : 'EMP') : /^EDU/.test(k.code) ? 'EDU' : /^ADDR/.test(k.code) ? 'ADDR' : { PAN: 'PAN', COURT: 'COURT' }[k.code] || 'GEN';
const vQueue = team => { const all = CANDS.flatMap(c => c.checks.filter(k => catBy(k.code).teams.includes(team)).map(k => ({ c, k }))), L = all.filter(x => x.c.group === 'Verification' && stBy(x.k.status).g !== 'Terminal').sort((a, b) => b.k.pct - a.k.pct), cur = all.find(x => x.k.id === S.vt); return (cur && !L.includes(cur) ? [cur, ...L] : L).map(({ c, k }) => [vType(k), `${esc(k.label)}${k.detail ? ` · ${esc(k.detail)}` : ''}`, esc(c.name), k.pct, k.status, k.id, k.tat]); };
VIEWS.verification = () => {
  const team = CHECK_TEAMS.find(t => t.id === S.tab.vteam) || CHECK_TEAMS[0], mine = vQueue(team.id), cur = mine.find(m => m[5] === S.vt) || mine[0];
  return `${head(team.name, `${team.d}. Results go to QC once every check on the case is complete.`, `${btn('Request third-party', { ic: 'send', act: 'go', data: 'data-r="thirdparty"' })}`)}
  ${cur ? `<div class="grid" style="grid-template-columns:minmax(250px,330px) minmax(0,1fr)" id="vgrid">
   <div class="card" style="overflow:hidden;align-self:start"><div class="toolbar"><div class="input-ic" style="max-width:none">${ic('search', 'sm')}<input class="input" placeholder="Search ${mine.length} checks" aria-label="Search checks" oninput="vqFind(this)"></div></div><div class="list vq">${mine.map(m => `<div class="li" data-act="selCheck" data-v="${m[5]}" style="cursor:pointer;${m === cur ? 'background:var(--accent-soft)' : ''}"><div class="meta"><b>${m[1]}</b><small>${m[2]}</small><div class="u-mt-6px">${chip(m[4])}</div></div><div style="width:64px">${bar(Math.min(m[3], 100), slaTone(m[3]))}<span class="tiny faint">${m[3]}%</span></div></div>`).join('')}</div></div>
   <div>${{ EMP: vEmp, EMP2: vEmp, EDU: vEdu, PAN: vPan, ADDR: vAddr, COURT: vCourt, GEN: vGen }[cur[0]](cur)}</div>
  </div>` : card('', empty('No open checks', `The ${team.name} has nothing waiting.`, 'circle-check'))}`;
};
const vqFind = el => { const q = el.value.trim().toLowerCase(); $$('.vq .li').forEach(x => { x.style.display = q && !x.textContent.toLowerCase().includes(q) ? 'none' : ''; }); };
const vGen = m => `<div class="card">${vHead(m)}<div class="card-b"><div class="form-grid">${field('Source checked', inp({ ph: 'e.g. Database, referee, institution' }))}${field('Checked on', inp({ t: 'date' }))}${field('Person contacted', inp({}))}${field('Contact', inp({}))}${field('Findings', ta({}), { full: true })}</div></div>${resultBar()}</div>`;
ACT.selCheck = el => { S.vt = el.dataset.v; rerender(); };
const vHead = (m, extra = '') => `<div class="card-b" style="border-bottom:1px solid var(--border)"><div class="row between"><div><h2>${m[1]}</h2><p class="muted small u-mt-1">${m[2]} · ${m[0] === 'EMP2' ? 'returned by QC: verifier details missing' : 'assigned to you'} · TAT ${m[6]} working days</p></div><div class="row">${chip(m[4])}<div style="width:140px">${sla(m[3])}</div></div></div>${extra}</div>`;
const resultBar = () => `<div class="card-f" style="justify-content:space-between"><div class="row tight">${btn('Upload evidence', { c: 'sm', ic: 'paperclip', act: 'fakeUpload' })}${btn('Log attempt', { c: 'sm', ic: 'history', act: 'logAttempt' })}</div><div class="row tight">${sel(['Propose result…', 'Verified – Clear', 'Verified – Discrepancy', 'Unable to Verify', 'Negative'], { c: 'sm', id: 'propRes' })}${btn('Submit to QC', { c: 'primary sm', ic: 'send-horizontal', act: 'submitQC' })}</div></div>`;
ACT.logAttempt = () => modal('Log verification attempt', `<div class="form-grid">${field('Attempt #', sel(['1', '2', '3']))}${field('Channel', sel(['Email', 'Phone (recorded)', 'Portal', 'Courier', 'In-person']))}${field('Contacted', inp({ v: 'HR Shared Services' }))}${field('Outcome', sel(['No response', 'Acknowledged', 'Response received', 'Refused'], { id: 'atOut' }))}${field('Next follow-up', inp({ t: 'date' }))}${field('Alternate source', sel(['—', 'EPFO establishment', 'Ex-manager reference', 'Vendor network']))}</div>`, { ok: 'Save attempt', onOk: () => { toast('Attempt logged · follow-up scheduled'); if (S.route === 'verification' && $('#atOut').value === 'Response received') ntResult(ntDesk(), ''); } });
ACT.submitQC = () => { const d = ntDesk(); const v = $('#propRes')?.value; if (!v || v.startsWith('Propose')) { toast('Choose a proposed result first', 'warn'); return; } if (v !== 'Verified – Clear') reasonDlg(`Submit "${v}"`, 'Adverse results never auto-clear. QC will route this to senior review and exception approval.', 'Submit to QC', () => { toast(`Submitted as ${v} · QC Team Lead notified`); ntResult(d, v); }); else { toast('Submitted to QC as Verified – Clear'); ntResult(d, v); } };
function vEmp(m) {
  return `<div class="card">${vHead(m, m[0] === 'EMP2' ? `<div class="callout bad u-mt-3">${ic('circle-x')}<div><b>QC rejected · Process · Major</b> — "Verifier name, designation and contact are mandatory for Clear." Correct and resubmit.</div></div>` : '')}
  <div class="card-b"><div class="grid g2">
   <div class="fieldset"><legend>Declared by candidate</legend><dl class="kv"><dt>Employer</dt><dd>Wipro Ltd</dd><dt>Employee ID</dt><dd>WP-448812</dd><dt>DOJ / DOE</dt><dd>12 Jul 2019 – 28 Feb 2024</dd><dt>Designation</dt><dd>Senior Software Engineer</dd><dt>Last CTC</dt><dd>₹14.2 L</dd><dt>Reporting manager</dt><dd>Sanjay Kulkarni</dd></dl></div>
   <div class="fieldset"><legend>HR response / EPFO</legend><div class="form-grid" style="grid-template-columns:1fr 1fr">${field('DOJ', inp({ t: 'date', v: '2019-07-12' }))}${field('DOE', inp({ t: 'date', v: '2024-04-15' }))}${field('Designation', inp({ v: 'Software Engineer' }))}${field('Exit status', sel(['Resigned', 'Terminated', 'Absconding', 'Contract ended']))}${field('Rehire eligible', sel(['Yes', 'No', 'Not disclosed']))}${field('Last CTC', inp({ v: '₹12.6 L' }))}</div></div>
  </div>
  <div class="grid g3 u-mt-14px">${[['Date difference', '47 days', 'bad', '> 30 days → review'], ['Level difference', 'Material', 'warn', 'Designation'], ['Salary variance', '12.7%', 'bad', '> 10%']].map(([a, b, t, c]) => `<div class="mini-stat" style="border-color:var(--${t === 'bad' ? 'bad' : 'warn'})"><span>${a}</span><b style="color:var(--${t})">${b}</b><span>${c}</span></div>`).join('')}</div>
  <div class="fieldset u-mt-14px"><legend>Verifier details · mandatory for Clear</legend><div class="form-grid c3">${field('Name', inp({ v: m[0] === 'EMP2' ? '' : 'Kavitha R', req: m[0] === 'EMP2' }), { req: true })}${field('Designation', inp({ v: m[0] === 'EMP2' ? '' : 'HR Ops Manager' }), { req: true })}${field('Contact', inp({ v: m[0] === 'EMP2' ? '' : 'kavitha.r@wipro.example' }), { req: true })}</div></div>
  <div class="row u-mt-3">${tchip('Attempts 2 / 3', 'warn')}${tchip('EPFO match ✓ (alt. source)', 'ok')}<span class="faint small">"Unable to Verify" needs 3 attempts + 1 alternate source</span></div>
  </div>${resultBar()}</div>`;
}
function vEdu(m) {
  const routes = [['DigiLocker / NAD (consent)', 'Instant · low cost', 'Not available for this institution', 'bad'], ['Board / university portal', '1–5 days · portal fee', 'Not supported', 'bad'], ['Direct institution request', '7–30 days · ₹300–₹2,000+ + courier', 'Selected · fee ₹1,200 paid', 'ok'], ['BGV vendor network', '3–10 days · by quote', 'Fallback', '']];
  return `<div class="card">${vHead(m)}<div class="card-b">
   <div class="callout ok u-mb-14px">${ic('badge-check')}<div>UGC fake-university list checked first — <b>Anna University</b> is recognised.</div></div>
   <h3 class="u-mb-10px">Verification route</h3><div class="grid g2">${routes.map((r, i) => `<label class="doc-tile" style="cursor:pointer;${r[3] === 'ok' ? 'border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)' : ''}"><input type="radio" name="route" ${r[3] === 'ok' ? 'checked' : ''} style="accent-color:var(--accent)"><div class="grow"><b class="small">${i + 1}. ${r[0]}</b><div class="faint tiny">${r[1]}</div><div class="u-mt-6px">${tchip(r[2], r[3])}</div></div></label>`).join('')}</div>
   <div class="form-grid c3 u-mt-14px">${field('Degree', inp({ v: 'B.E. Computer Science' }))}${field('Register no.', inp({ v: '31121104012' }))}${field('Year of passing', inp({ v: '2016' }))}${field('Class / CGPA', inp({ v: 'First class · 7.9' }))}${field('Pass-through fee', inp({ v: '₹1,200' }), { hint: 'Auto-added to invoice' })}${field('Courier AWB', inp({ v: 'BD 7741 2290 IN' }))}</div>
   <div class="row u-mt-3">${tchip('Request sent 08 Nov', 'info')}${tchip('Next follow-up 26 Nov', 'warn')}</div>
  </div>${resultBar()}</div>`;
}
function vPan(m) {
  return `<div class="card">${vHead(m)}<div class="card-b"><div class="grid g2">
   <div class="fieldset"><legend>PAN API</legend><dl class="kv"><dt>PAN</dt><dd class="mono">BQXPK4471D</dd><dt>Status</dt><dd>${tchip('Valid · Active', 'ok')}</dd><dt>Name on PAN</dt><dd>CHARAN S IYER</dd><dt>Declared name</dt><dd>Charan Iyer</dd><dt>API cost</dt><dd>₹3.00 · logged</dd></dl></div>
   <div class="fieldset"><legend>Name-match score</legend><div class="row" style="gap:18px"><div class="ring" style="--p:86;--c:var(--ok);width:90px;height:90px"><span style="font-size:20px">0.86</span></div><div class="small"><p>Threshold for auto-pass: <b>0.85</b></p><p class="muted u-mt-6px">Middle initial "S" missing in declared name. Token-sorted fuzzy match.</p></div></div></div>
  </div><div class="fieldset u-mt-14px"><legend>API transaction log</legend><div class="tbl-wrap"><table class="t"><thead><tr><th>Time</th><th>Endpoint</th><th>Status</th><th class="num">Latency</th><th class="num">Cost</th></tr></thead><tbody><tr><td>14:02:11</td><td class="mono small">pan/verify</td><td>${tchip('200', 'ok')}</td><td class="num">412 ms</td><td class="num">₹3.00</td></tr><tr><td>14:02:09</td><td class="mono small">pan/verify</td><td>${tchip('429 retry', 'warn')}</td><td class="num">88 ms</td><td class="num">₹0.00</td></tr></tbody></table></div></div></div>${resultBar()}</div>`;
}
function vAddr(m) {
  return `<div class="card">${vHead(m)}<div class="card-b"><div class="grid g2">
   <div><div class="map"><div class="rad" style="left:52%;top:52%;width:110px;height:110px"></div><div class="pin" style="left:52%;top:52%">${ic('map-pin')}</div><div class="pin" style="left:58%;top:44%;opacity:.7">${ic('map-pin')}</div></div><p class="faint tiny u-mt-6px">Declared address pin vs candidate's geo-tagged capture · distance 140 m (within 250 m tolerance)</p></div>
   <div><dl class="kv"><dt>Declared</dt><dd>No. 14, 2nd Cross, Anna Nagar West, Chennai 600040</dd><dt>Mode</dt><dd>Digital self-verification (low-risk role)</dd><dt>Captured</dt><dd>23 Nov 18:42 · GPS ±12 m</dd><dt>Photos</dt><dd>Door with number, street, landmark</dd><dt>Residence</dt><dd>Owned · since 2015</dd><dt>Neighbour</dt><dd>Confirmed by Mr. Ganesan (No. 16)</dd></dl></div></div>
   <div class="grid g3 u-mt-14px">${['Front door', 'Street view', 'Landmark'].map(x => `<div class="doc-tile" style="flex-direction:column;align-items:stretch"><div style="height:80px;border-radius:6px;background:linear-gradient(135deg,var(--surface-3),var(--teal-soft));display:grid;place-items:center;color:var(--ink-3)">${ic('camera')}</div><b class="small">${x}</b><span class="tiny faint">13.0878°N 80.2101°E</span></div>`).join('')}</div>
   <div class="row u-mt-3">${btn('Convert to field visit', { c: 'sm', ic: 'truck', act: 'go', data: 'data-r="vendors"' })}</div></div>${resultBar()}</div>`;
}
function vCourt(m) {
  return `<div class="card">${vHead(m)}<div class="card-b"><div class="callout warn u-mb-14px">${ic('gavel')}<div>Digital court search returned <b>2 possible hits</b>. Mandatory human review before any result.</div></div>
  <div class="tbl-wrap card u-no-shadow"><table class="t stack-sm"><thead><tr><th>Case</th><th>Court</th><th>Party name</th><th>Father's name</th><th>Match</th><th>Decision</th></tr></thead><tbody><tr><td data-l="Case" class="mono small">CC 1142/2019</td><td data-l="Court">JM-II, Egmore</td><td data-l="Party">Elango R</td><td data-l="Father">Ramasamy</td><td data-l="Match">${tchip('Name only · 0.64', 'warn')}</td><td data-l="Decision">${sel(['Not the candidate', 'Same person', 'Needs clarification'], { c: 'sm', v: 'Not the candidate' })}</td></tr><tr><td data-l="Case" class="mono small">OS 88/2021</td><td data-l="Court">District Court, Salem</td><td data-l="Party">Elango Reddy</td><td data-l="Father">Venkat Reddy</td><td data-l="Match">${tchip('Name + father · 0.91', 'bad')}</td><td data-l="Decision">${sel(['Not the candidate', 'Same person', 'Needs clarification'], { c: 'sm', v: 'Needs clarification' })}</td></tr></tbody></table></div>
  <div class="u-mt-3">${field('Reviewer notes', ta({ v: 'OS 88/2021 is a civil property suit; DOB not available in record. Clarification raised with candidate.' }))}</div></div>${resultBar()}</div>`;
}

/* ---------- THIRD-PARTY TRACKER ---------- */
VIEWS.thirdparty = () => `${head('Third-party request tracker', 'Employer, institution and referee requests with a follow-up schedule and attempt log. "Unable to Verify" requires 3 attempts + 1 alternate source.', btn('New request', { c: 'primary', ic: 'plus', act: 'newTP' }))}
  <div class="grid g4 u-mb-gap">${kpi({ l: 'Awaiting response', v: 23, ic: 'hourglass', tone: 'info' })}${kpi({ l: 'Follow-ups due today', v: 6, ic: 'calendar', tone: 'warn' })}${kpi({ l: 'Overdue', v: 4, ic: 'siren', tone: 'bad' })}${kpi({ l: 'Response rate (30d)', v: '81%', ic: 'trending-up', tone: 'ok', tr: 3 })}</div>
  ${table('tp', { key: 'id', rows: THIRD, open: 'openTP', filters: [{ k: 'type', l: 'Type', opts: ['Employer', 'Institution', 'Referee'] }, { k: 'channel', l: 'Channel', opts: [...new Set(THIRD.map(t => t.channel))] }],
  cols: [{ k: 'cand', l: 'Candidate / check', r: t => `<b>${t.cand}</b><div class="faint tiny">${t.check}</div>` }, { k: 'party', l: 'Third party', r: t => `<span class="small">${t.party}</span>` }, { k: 'type', l: 'Type', r: t => tchip(t.type, t.type === 'Employer' ? 'info' : t.type === 'Institution' ? 'teal' : '') }, { k: 'sent', l: 'Sent' }, { k: 'attempts', l: 'Attempts', r: t => `<div class="row tight">${[1, 2, 3].map(i => `<span style="width:10px;height:10px;border-radius:3px;background:${i <= t.attempts ? 'var(--accent)' : 'var(--surface-3)'}"></span>`).join('')}${t.attempts > 3 ? '<span class="tiny">+1</span>' : ''}</div>`, cls: '' }, { k: 'next', l: 'Next follow-up', r: t => t.next === 'Overdue' ? tchip('Overdue', 'bad') : t.next === '24 Nov' ? tchip('Today', 'warn') : `<span class="small">${t.next}</span>` }, { k: 'status', l: 'Status', r: t => `<span class="small">${t.status}</span>` }, { k: 'alt', l: 'Alternate source', r: t => `<span class="small faint">${t.alt}</span>` }] })}`;
ACT.openTP = el => { const t = THIRD.find(x => x.id === el.dataset.id); drawer(`${t.id} · ${t.party}`, `<dl class="kv u-mb-4"><dt>Candidate</dt><dd>${t.cand}</dd><dt>Check</dt><dd>${t.check}</dd><dt>Channel</dt><dd>${t.channel}</dd><dt>Status</dt><dd>${t.status}</dd></dl><h3 class="u-mb-10px">Attempt log</h3><div class="timeline">${[...Array(t.attempts)].map((_, i) => `<div class="tl ${i === t.attempts - 1 ? 'warn' : ''}"><div class="row between"><b>Attempt ${i + 1} · ${i % 2 ? 'Phone (recorded)' : 'Email'}</b><time>${fmtDs(dAdd(TODAY, -(t.attempts - i) * 3))}</time></div><p>${i === t.attempts - 1 ? 'No response — follow-up scheduled' : 'Sent to HR / registrar with signed consent and authorisation letter'}</p></div>`).join('')}</div><hr class="divider"><h3 class="u-mb-10px">Follow-up schedule</h3><div class="steps"><span class="done">Day 0 email</span><span class="done">Day 3 email</span><span class="on">Day 5 call</span><span>Day 8 escalate</span><span>Alt. source</span></div>`, { foot: `<button class="btn" data-act="logAttempt">${ic('history', 'sm')}Log attempt</button><button class="btn primary" data-act="toastAct" data-m="Follow-up email sent from Zoho Mail">${ic('send', 'sm')}Send follow-up</button>` }); };
ACT.newTP = () => modal('New third-party request', `<div class="form-grid">${field('Candidate', sel(CANDS.slice(0, 12).map(c => c.name)), { req: true })}${field('Check', sel(['Employment 1', 'Employment 2', 'Reference', 'Education – UG', 'Education – PG']))}${field('Organisation', inp({ ph: 'Employer / institution' }), { req: true })}${field('Contact email / phone', inp({ ph: 'hr@…' }))}${field('Channel', sel(['Email', 'Phone', 'Portal', 'Courier']))}${field('Follow-up cadence', sel(['Every 3 working days', 'Every 2 working days', 'Weekly']))}</div><div class="u-mt-3">${sw('Attach signed consent & authorisation letter', true)}</div>`, { ok: 'Send request', onOk: () => toast('Request sent · follow-ups scheduled') });

/* ---------- INSUFFICIENCY ---------- */
/* insufficiency records — shared by the Insufficiency page and email templates ({{Insufficiency_Details}}) */
const insRows = () => CANDS.filter(c => c.status === 'Insufficient' || c.status === 'On Hold').map((c, i) => ({ ...c, missing: ['Relieving letter', 'UG degree certificate', 'Address proof', 'Payslips (3)', 'Consent for credit check', 'Passport copy'][i % 6], since: fmtDs(dAdd(TODAY, -(i % 5) - 1)), age: (i % 5) + 1, informed: i % 3 === 0 ? 'Not yet' : i % 3 === 1 ? 'Informed · awaiting' : 'Client replied' }));
VIEWS.insufficiency = () => {
  const rows = insRows();
  return `${head('Insufficiency', 'No response after 3 days of DE calls → status Insufficient, SLA paused with reason. CRT informs the client, who provides the documents, waives the check, or stops it (partial billing).', '')}
  <div class="grid g-main u-mb-gap">
   <div class="grid g3">${kpi({ l: 'Open insufficiencies', v: rows.length, ic: 'circle-pause', tone: 'pause' })}${kpi({ l: 'Client not yet informed', v: rows.filter(r => r.informed === 'Not yet').length, ic: 'mail', tone: 'warn' })}${kpi({ l: 'Avg ageing', v: '3.4 d', ic: 'hourglass', tone: 'info' })}</div>
   ${card('Ageing buckets', `<div class="fig sm" style="height:120px"><canvas id="chIns"></canvas></div>`)}
  </div>
  ${table('ins', { key: 'id', rows, open: 'openCand', bulk: [{ l: 'Inform client', ic: 'mail', act: 'informClient' }],
    filters: [{ k: 'client', l: 'Client', opts: CLIENTS.map(c => c.code) }, { k: 'informed', l: 'Client', opts: ['Not yet', 'Informed · awaiting', 'Client replied'] }],
    cols: [{ k: 'name', l: 'Candidate', r: c => person(c.name, `${c.id} · ${c.client}`) }, { k: 'missing', l: 'Missing / reason', r: c => `<span class="small">${c.missing}</span>` }, { k: 'status', l: 'Status', r: c => chip(c.status) }, { k: 'since', l: 'SLA paused since', r: c => `<span class="small">${c.since}</span>` }, { k: 'age', l: 'Ageing', r: c => tchip(`${c.age} d`, c.age > 3 ? 'bad' : 'warn'), cls: '' }, { k: 'informed', l: 'Client', r: c => tchip(c.informed, c.informed === 'Not yet' ? 'warn' : c.informed === 'Client replied' ? 'ok' : 'info') },
      { k: 'act', l: 'Resolution', sort: false, r: c => `<div class="row tight nowr">${btn('Inform', { c: 'xs', act: 'informClient' })}${btn('Provided', { c: 'xs', act: 'insResolve', data: 'data-v="provided"' })}${btn('Waive', { c: 'xs', act: 'insResolve', data: 'data-v="waive"' })}${btn('Stop', { c: 'xs', act: 'insResolve', data: 'data-v="stop"' })}</div>` }] })}`;
};
const _ins = VIEWS.insufficiency; VIEWS.insufficiency = () => { chart('chIns', () => ({ type: 'bar', data: { labels: ['0–2 d', '3–5 d', '6–10 d', '> 10 d'], datasets: [{ data: [4, 3, 1, 1], backgroundColor: [cssv('--pause'), cssv('--pause') + 'bb', cssv('--sq-amber-600'), cssv('--bad')], borderRadius: 6, maxBarThickness: 34 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: axes() } })); return _ins(); };
ACT.informClient = () => modal('Inform client · insufficiency', `${field('To', inp({ v: 'hr.bgv@zentrix.example; rahul.menon@zentrix.example' }))}<div style="height:10px"></div>${field('Subject', inp({ v: 'Insufficiency – Keerthana Shetty (CAN-26281) – action needed' }))}<div style="height:10px"></div>${field('Message', ta({ v: 'Dear Rahul,\n\nWe have been unable to obtain the relieving letter for Keerthana Shetty after three consecutive days of calls (22–24 Nov, recorded) and WhatsApp/email reminders.\n\nThe SLA for this check is paused from 24 Nov. Please choose one:\n1) Provide the document via the portal\n2) Waive the check (it will be shown as waived in the report)\n3) Stop the check (partial billing applies)\n\nRegards,\nPriya S, CRT' }))}<div class="u-mt-10px">${sw('Also notify in client portal', true)}</div>`, { size: 'lg', ok: 'Send to client', onOk: () => toast('Client informed via Zoho Mail + portal') });
ACT.insResolve = el => { const v = el.dataset.v; const id = el.closest('[data-id]')?.dataset.id, ck = el.closest('[data-chk]')?.dataset.chk; if (v === 'provided') { toast('Documents received · SLA resumed · due date extended by paused days'); ntInsDone(id, v, '', ck); } else reasonDlg(v === 'waive' ? 'Record client waiver' : 'Stop check on client instruction', v === 'waive' ? 'The check will be shown as Waived in the final report.' : 'Completed work is billed partially per contract.', v === 'waive' ? 'Record waiver' : 'Stop check', r => { toast(v === 'waive' ? 'Waiver recorded · shown in report' : 'Check stopped · partial billing line added', 'warn'); ntInsDone(id, v, r, ck); }, { label: 'Client instruction reference', ph: 'e.g. email from Rahul Menon, 24 Nov 15:20', danger: v === 'stop' }); };

/* ================= VIEWS 3: QC, QC analytics, reports, SLA, MIS, billing ================= */
const ERR_CATS = ['Data entry', 'Wrong tag', 'Missing doc not flagged', 'Wrong result', 'Process', 'Communication', 'Report'];
VIEWS.qc = () => {
  const t = S.tab.qc || 'assign';
  const qcC = CANDS.filter(c => c.group === 'QC' || c.status === 'Verified – Discrepancy').slice(0, 10);
  const body = { assign: qcAssign, review: qcReview, returned: qcReturned, exceptions: qcExceptions }[t](qcC);
  return `${head('QC review', 'After the verification team completes every check, the case is assigned to the QC Team Lead, who allocates a reviewer — never the preparer. Reviewers check Data Entry and verification work, record mistakes, reject and return, or approve.', `${btn('QC analytics', { ic: 'chart-column', act: 'go', data: 'data-r="qcanalytics"' })}`)}
  <div class="grid g4 u-mb-gap">${kpi({ l: 'Awaiting assignment', v: 6, ic: 'user-check', tone: 'warn' })}${kpi({ l: 'In review', v: 8, ic: 'clipboard-check' })}${kpi({ l: 'Returned for correction', v: 3, ic: 'circle-x', tone: 'bad' })}${kpi({ l: 'Exception approvals', v: 2, ic: 'shield-alert', tone: 'pause' })}</div>
  <div class="card u-overflow-hidden">${tabs([['assign', 'Assign reviewers', 6], ['review', 'Review workspace', 8], ['returned', 'Returned', 3], ['exceptions', 'Exception approvals', 2]], t, 'qc', 'pad')}${body}</div>`;
};
function qcAssign(qc) {
  return `<div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>Candidate</th><th>Client</th><th>Checks</th><th>Prepared by</th><th>Proposed result</th><th>Reviewer</th><th>Senior re-review</th><th></th></tr></thead><tbody>${qc.slice(0, 6).map((c, i) => `<tr><td data-l="Candidate">${person(c.name, c.id)}</td><td data-l="Client"><span class="tag">${c.client}</span></td><td data-l="Checks" class="num">${c.total}</td><td data-l="Prepared">${av(c.de, 'sm')} ${av(c.exec, 'sm')}</td><td data-l="Proposed">${gar(i === 2 ? 'A' : i === 4 ? 'R' : 'G')}</td><td data-l="Reviewer">${sel(QCS.filter(q => q.name !== c.exec).map(q => [q.id, `${q.name} (${q.load})`]), { c: 'sm', ph: 'Assign…' })}</td><td data-l="Re-review">${i === 1 ? tchip('5% sample', 'info') : '<span class="faint small">—</span>'}</td><td>${btn('Assign', { c: 'xs primary', act: 'toastAct', data: 'data-m="Reviewer assigned · preparer excluded"' })}</td></tr>`).join('')}</tbody></table></div><div class="card-f"><span class="faint small grow">Reviewer list automatically excludes anyone who edited the case.</span>${btn('Auto-assign by load', { c: 'sm', ic: 'sparkles', act: 'toastAct', data: 'data-m="6 cases assigned to QC reviewers by load"' })}</div>`;
}
function qcReview(qc) {
  const c = qc[0] || CANDS[0];
  const items = ['Candidate details match ID & declared data', 'Document authenticity (no tampering signs)', 'Completeness — all mandatory documents tagged', 'Consistency across documents & results', 'Employment history & verifier details', 'Resume parse & gap checks'];
  return `<div class="grid g-side u-gap-0"><div class="u-divider-r"><div class="card-b">${person(c.name, `${c.id} · ${clientBy(c.client).name}`, '')}<div class="row tight u-mt-10px">${chip(c.status)}${tchip(c.pkg, 'accent')}</div><hr class="divider"><h3 class="u-mb-2">QC checklist</h3><div class="col u-gap-2">${items.map((x, i) => `<label class="check"><input type="checkbox" ${i < 4 ? 'checked' : ''}> ${x}</label>`).join('')}</div><hr class="divider"><dl class="kv"><dt>Preparers</dt><dd>${c.de} (DE), ${c.exec} (Exec)</dd><dt>Reviewer</dt><dd>Anitha Krishnan</dd><dt>QC TAT</dt><dd>3.2 h elapsed</dd></dl></div></div>
  <div><div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>Check</th><th>Executive result</th><th>Evidence</th><th>QC decision</th><th></th></tr></thead><tbody>${c.checks.map((k, i) => `<tr><td data-l="Check"><b class="small">${k.label}</b><div class="faint tiny">${k.assignee}</div></td><td data-l="Result">${chip(i === 2 ? 'Verified – Discrepancy' : 'Verified – Clear')}</td><td data-l="Evidence"><span class="tag">${ic('paperclip', 'sm')}${(i % 3) + 1}</span></td><td data-l="Decision"><div class="seg" data-seg="qcd${i}"><button class="${i === 3 ? '' : 'on'}" data-act="seg" data-v="Approve">Approve</button><button class="${i === 3 ? 'on' : ''}" data-act="seg" data-v="Reject">Reject</button></div></td><td>${btn('Log error', { c: 'xs', ic: 'flag', act: 'logErr', data: `data-k="${esc(k.label)}" data-u="${esc(k.assignee)}" data-c="${esc(c.name)}"` })}</td></tr>`).join('')}</tbody></table></div>
  <div class="card-f"><span class="faint small grow">Discrepancy in Employment 2 → senior review + exception approval after QC.</span>${btn('Reject & return', { c: 'sm', ic: 'circle-x', act: 'qcReject', data: `data-id="${c.id}"` })}${btn('Approve case', { c: 'sm ok', ic: 'circle-check', act: 'qcApprove' })}</div></div></div>`;
}
ACT.logErr = el => modal('Record QC error', `<div class="form-grid">${field('Category', sel(ERR_CATS, { req: true, ph: 'Select category' }), { req: true })}${field('Severity', seg(['Critical', 'Major', 'Minor'], 'Major', 'sev'))}${field('Check', inp({ v: el.dataset.k || 'Employment 1', ro: true }))}${field('Candidate', inp({ v: el.dataset.c || '', ro: true }))}${field('Field', inp({ v: 'Date of exit' }))}${field('Responsible user', sel([el.dataset.u || 'Ramesh Babu', 'Lakshmi Venkat', 'Deepak Thangaraj']), { hint: 'From edit history · changing it needs a reason' })}${field('Value before', inp({ v: '31-03-2024' }))}${field('Value after (corrected)', inp({ v: '31-03-2023' }))}<div class="full">${field('Description', ta({ ph: 'What was wrong and why', req: true }), { req: true })}</div></div><div class="callout warn u-mt-3">${ic('repeat-2')}<div>Repeat count for <b>${el.dataset.u || 'this user'}</b> + this category in 30 days: <b>3</b> — a training trigger will fire at 4.</div></div>`, { size: 'lg', ok: 'Record error', onOk: () => toast('Error recorded against responsible user · QC Rejected') });
ACT.qcReject = el => { const q = ntQcPick(el); reasonDlg('Reject & return for correction', 'The case returns to the responsible users. The SLA clock keeps running.', 'Reject & return', r => { toast('QC Rejected · returned to verification team', 'warn'); ntFire('qc_rej', { ...q, remarks: r }); }, { danger: true }); };
ACT.qcApprove = () => toast('QC Approved · ready for report composition');
function qcReturned() {
  return `<div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>Candidate</th><th>Check</th><th>Category</th><th>Severity</th><th>Returned to</th><th>Since</th><th>Status</th></tr></thead><tbody>${ntQcRows()}${QC_ERRORS.slice(0, 3).map(e => `<tr><td data-l="Candidate">${person(e.cand)}</td><td data-l="Check">${e.check}</td><td data-l="Category">${tchip(e.cat, 'info')}</td><td data-l="Severity">${tchip(e.sev, e.sev === 'Critical' ? 'bad' : e.sev === 'Major' ? 'warn' : '')}</td><td data-l="Returned to">${person(e.user)}</td><td data-l="Since">${e.date}</td><td data-l="Status">${tchip('Correction in progress', 'warn')}</td></tr>`).join('')}</tbody></table></div>`;
}
function qcExceptions() {
  const ex = [['Vasanth Kumar', 'ORH', 'Address – physical', 'Verified – Discrepancy', 'Candidate not residing at declared address for 8 months', 'Senior review done', 'Awaiting Manager'], ['Imran Khan', 'MRB', 'Employment 1', 'Negative', 'Terminated — misconduct (HR confirmed); rehire: No', 'Senior review pending', '—']];
  return `<div class="card-b"><div class="callout bad u-mb-14px">${ic('shield-alert')}<div>Adverse results never auto-clear. Senior review + Manager exception approval is required, and the client acknowledges in the portal.</div></div><div class="grid g2">${ex.map(e => `<div class="check-card"><div class="row between">${person(e[0], `${e[1]} · ${e[2]}`, '')}${chip(e[3])}</div><p class="small">${e[4]}</p><div class="steps"><span class="done">QC approved</span><span class="${e[5].includes('done') ? 'done' : 'on'}">Senior review</span><span class="${e[6] === 'Awaiting Manager' ? 'on' : ''}">Manager approval</span><span>Client acknowledge</span></div><div class="row end">${btn('View evidence', { c: 'sm', ic: 'eye' })}${btn('Approve exception', { c: 'sm primary', act: 'approveExc' })}</div></div>`).join('')}</div></div>`;
}
ACT.approveExc = () => reasonDlg('Approve exception', 'Records your approval of an adverse result for reporting. Client acknowledgement will be requested.', 'Approve', () => toast('Exception approved · client acknowledgement requested'));

VIEWS.qcanalytics = () => {
  const users = ['Ramesh Babu', 'Nisha Pillai', 'Lakshmi Venkat', 'Deepak Thangaraj', 'Gokul Senthil', 'Fathima Nazeer', 'Sneha Raman'];
  return `${head('QC analytics', 'Throughput, QC TAT, first-pass rate, error rate by user / team / check / client, category Pareto and the repeat-error watchlist.', `${seg(['7 days', '30 days', 'Quarter'], '30 days', 'qcr')}${btn('Export', { ic: 'download', act: 'toastAct', data: 'data-m="QC MIS exported (Excel)"' })}`)}
  <div class="grid g4 u-mb-gap">${kpi({ l: 'Checks reviewed', v: '1,284', ic: 'clipboard-check', tr: 6 })}${kpi({ l: 'QC TAT (median)', v: '4.6 h', ic: 'timer', tone: 'info', tr: -9, inv: true })}${kpi({ l: 'First-pass rate', v: '91.6%', ic: 'badge-check', tone: 'ok', tr: 2.1 })}${kpi({ l: 'Error rate', v: '3.8%', ic: 'badge-alert', tone: 'bad', tr: -0.6, inv: true })}</div>
  <div class="grid g2">${card('Error category Pareto', `<div class="fig"><canvas id="chPareto"></canvas></div>`, { sub: 'Count and cumulative %' })}${card('Error rate by user', `<div class="fig"><canvas id="chUserErr"></canvas></div>`, { sub: 'Errors per 100 items handled' })}</div>
  <div class="grid g-main u-mt-gap">
   ${card('Error rate heatmap · check type × client', `<div class="tbl-wrap"><table class="t heat"><thead><tr><th>Check</th>${CLIENTS.slice(0, 6).map(c => `<th style="text-align:center">${c.code}</th>`).join('')}</tr></thead><tbody>${[['Address', 2], ['Employment', 0], ['Reference', 5], ['Education', 1], ['Court', 4], ['Identity', 3]].map(([k, i]) => `<tr><td style="text-align:left">${k}</td>${CLIENTS.slice(0, 6).map((c, j) => { const v = ((i * 7 + j * 5) % 9) * .9 + .4; return `<td style="background:color-mix(in srgb,var(--bad) ${Math.round(v * 9)}%,transparent)">${v.toFixed(1)}%</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`)}
   ${card('Repeat-error watchlist', users.slice(0, 5).map((u, i) => `<div class="watch">${av(u, 'sm')}<div class="grow"><b class="small">${u}</b><div class="faint tiny">${['Data entry ×5', 'Wrong tag ×2', 'Missing doc ×2', 'Process ×2', 'Wrong result ×1'][i]} · 30 days</div></div>${i === 0 ? tchip('Training triggered', 'bad') : i < 3 ? tchip('Watch', 'warn') : tchip('OK', 'ok')}</div>`).join(''), { sub: 'Same user + category within 30 days' })}
  </div>
  <div class="u-mt-gap">${table('qcerr', { title: 'Error register', sub: 'Every QC error with responsible user, severity, repeat count and dispute outcome', key: 'id', rows: QC_ERRORS, filters: [{ k: 'cat', l: 'Category', opts: ERR_CATS }, { k: 'sev', l: 'Severity', opts: ['Critical', 'Major', 'Minor'] }],
    cols: [{ k: 'cat', l: 'Category', r: e => tchip(e.cat, 'info') }, { k: 'sev', l: 'Severity', r: e => tchip(e.sev, e.sev === 'Critical' ? 'bad' : e.sev === 'Major' ? 'warn' : '') }, { k: 'user', l: 'Responsible', r: e => person(e.user) }, { k: 'cand', l: 'Candidate / check', r: e => `<b class="small">${e.cand}</b><div class="faint tiny">${e.check}</div>` }, { k: 'field', l: 'Field: before → after', r: e => `<span class="small">${e.field}: <s class="faint">${e.before}</s> → <b>${e.after}</b></span>` }, { k: 'repeat', l: 'Repeat', r: e => tchip('×' + e.repeat, e.repeat >= 4 ? 'bad' : e.repeat >= 2 ? 'warn' : ''), cls: '' }, { k: 'reviewer', l: 'QC reviewer', r: e => av(e.reviewer, 'sm') }, { k: 'dispute', l: 'Dispute', r: e => `<span class="small">${e.dispute}</span>` }] })}</div>
  <div class="callout u-mt-gap">${ic('repeat-2')}<div><b>5% senior re-review</b> of approved checks: 64 sampled this month, 2 overturned (3.1%).</div></div>`;
};
const _qca = VIEWS.qcanalytics; VIEWS.qcanalytics = () => {
  chart('chPareto', () => { const d = [38, 21, 14, 9, 7, 6, 5]; let s = 0; const tot = d.reduce((a, b) => a + b); const cum = d.map(x => Math.round((s += x) / tot * 100)); return { type: 'bar', data: { labels: ERR_CATS, datasets: [{ type: 'bar', label: 'Errors', data: d, backgroundColor: gbar(cssv('--accent'), cssv('--accent-3')), borderRadius: 8, yAxisID: 'y' }, { type: 'line', label: 'Cumulative %', data: cum, borderColor: cssv('--bad'), pointRadius: 3, yAxisID: 'y1', tension: .2 }] }, options: { plugins: { legend: legend() }, scales: { ...axes(), y1: { position: 'right', min: 0, max: 100, grid: { display: false }, ticks: { color: cssv('--ink-3'), callback: v => v + '%' } } } } }; });
  chart('chUserErr', () => ({ type: 'bar', data: { labels: ['Ramesh B', 'Nisha P', 'Lakshmi V', 'Deepak T', 'Gokul S', 'Fathima N', 'Sneha R'], datasets: [{ label: 'Error rate %', data: [7.9, 4.2, 2.1, 3.3, 4.8, 1.6, 1.2], backgroundColor: c => c.raw > 4 ? cssv('--bad') : c.raw > 3 ? cssv('--sq-amber-600') : cssv('--ok'), borderRadius: 5, maxBarThickness: 28 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: axes() } }));
  return _qca();
};

/* ---------- REPORTS ---------- */
S.rep = 0; S.repSum = {}; S.repTpl = {};
VIEWS.reports = () => {
  const t = S.tab.rep || 'compose';
  const list = CANDS.filter(c => c.group === 'Terminal' || c.status === 'QC Approved').slice(0, 8);
  setTimeout(repFit);
  return `${head('Reports', 'Review the report, edit the summary and send it to a checker. Once approved, the version is locked and delivered to the client.', btn('Report templates', { ic: 'file-text', act: 'go', data: 'data-r="forms"' }))}
  <div class="card u-overflow-hidden">${tabs([['compose', 'Ready to compose', list.length], ['checker', 'Awaiting checker', 4], ['delivered', 'Delivered', 37], ['versions', 'Re-issues & versions', 3]], t, 'rep', 'pad')}
  ${t === 'compose' ? (list.length ? repCompose(list) : `<div class="card-b">${empty('No reports to compose', 'Cases that pass QC are listed here for the final report.', 'file-check-2')}</div>`) : t === 'checker' ? repChecker() : t === 'delivered' ? repDelivered() : repVersions()}</div>`;
};
/* ---- case → report data (same five statuses as the printed report) ---- */
const REP_ST = { 'Verified – Clear': 'Positive', 'QC Approved': 'Positive', Closed: 'Positive', Negative: 'Negative', 'Verified – Discrepancy': 'Neutral', 'Unable to Verify': 'Dilemma' };
const REP_TONE = { Positive: 'ok', Negative: 'bad', Neutral: 'warn', Dilemma: 'warn', Interim: 'info' };
const REP_NOTE = { Positive: 'NA', Negative: 'Does not match', Neutral: 'Discrepancy noted', Dilemma: 'Could not be verified', Interim: 'In progress' };
const repWorst = L => ['Interim', 'Negative', 'Neutral', 'Dilemma'].find(s => L.includes(s)) || 'Positive';   // an open check makes the whole report interim
const repSt = k => REP_ST[k.status] || 'Interim';
const repResult = c => repWorst(c.checks.map(repSt));
const repId = c => `RPT-${c.client}-0${c.id.slice(-3)}`;
/* one row per check type; several employers become quantity 2, 3 … */
const repRows = c => [...new Set(c.checks.map(k => k.code))].map(code => {
  const L = c.checks.filter(k => k.code === code), s = repWorst(L.map(repSt)), k = catBy(code);
  return { n: k.name, d: L.map(x => x.detail).filter(Boolean).join(', ') || `${k.cat === 'Identity' ? 'ID' : k.cat} details`, q: L.length, s, all: L.map(repSt), m: REP_NOTE[s] };
});
const repSummary = c => {
  if (S.repSum[c.id] != null) return S.repSum[c.id];
  const bad = repRows(c).filter(r => r.s !== 'Positive');
  return `${c.name} was verified across ${c.total} checks. ${bad.length ? `${bad.map(r => `${r.n}: ${r.m.toLowerCase()}`).join('; ')}. All other checks are positive.` : 'All checks are positive.'}`;
};
function repData(c) {
  const cu = typeof cstByCode === 'function' ? cstByCode(c.client) : null, cl = clientBy(c.client), b = new Date(c.dob);
  let age = TODAY.getFullYear() - b.getFullYear(); if (TODAY < new Date(TODAY.getFullYear(), b.getMonth(), b.getDate())) age--;
  return { result: repResult(c), checks: repRows(c), ph: {
    candidate_name: c.name, candidate_id: c.id, candidate_dob: c.dob, candidate_age: isNaN(age) ? '' : String(age), candidate_gender: c.gender || '', candidate_contact: c.mobile, candidate_address: c.address || c.city, received_date: fmtD(c.created), report_date: fmtD(TODAY), report_remarks: repSummary(c),
    client_name: cu ? cu.name : cl.name, client_ref: cu ? cu.id : c.client, client_contact: cu ? `${cu.email} / ${cu.phone}` : cl.email, client_address: cu ? cu.address : cl.state, contract_ref: '', document_ref: repId(c),
    case_reference: c.id, verification_type: c.pkg, verification_date: fmtD(TODAY), verification_status: repResult(c), verification_remarks: repSummary(c), verified_by: c.exec, company_name: 'Voltech HR Services Pvt. Ltd.' } };
}
/* report format: picked here → the client's report format → the first active one */
const repTpls = () => ftStore().list.filter(t => t.status === 'Active' && t.purpose === 'Report' && t.fmt === 'document');
const repTplOf = c => { const L = repTpls(), cu = typeof cstByCode === 'function' ? cstByCode(c.client) : null; return L.find(t => t.id === S.repTpl[c.id]) || L.find(t => cu && t.id === cu.report) || L[0]; };
const repHTML = c => { const t = repTplOf(c), d = t ? (ftLive(t) || t).data || t.data : ftBvReport(); return fbDocPage(d.body, 'view', repData(c)); };
const reportPaper = c => `<div class="rp-fit" data-rep="${c.id}">${repHTML(c)}</div>`;
/* keep the A4 proportions: scale the page down to the space available */
function repFit() { $$('.rp-fit').forEach(w => { const st = getComputedStyle(w), room = w.clientWidth - parseFloat(st.paddingLeft) * 2; [...w.children].forEach(p => { p.style.zoom = ''; p.style.maxWidth = ''; if (innerWidth > 640 && room > 0) { p.style.maxWidth = 'none'; p.style.zoom = Math.min(1, room / p.offsetWidth); } }); }); }
addEventListener('resize', repFit);
const repPaint = c => { const w = $(`.rp-fit[data-rep="${c.id}"]`); if (w) { w.innerHTML = repHTML(c); repFit(); } };
/* annexures follow the checks on the case */
const repAnnex = c => ['Consent form', ...c.checks.map(k => ({ Address: 'Address: photos with location', Employment: k.code === 'EMP' ? `${k.label}: HR response` : '', Education: `${k.label}: institution response`, Criminal: k.code === 'COURT' ? 'Court search result' : 'Police verification' })[k.cat]).filter(Boolean)];
function repCompose(list) {
  const c = list[S.rep] || list[0], tp = repTplOf(c), T = repTpls();
  return `<div class="rpg">
   <div class="rpg-side">
    <div class="rpg-q">${list.map((x, i) => `<button type="button" class="${x === c ? 'on' : ''}" data-act="selRep" data-i="${i}" ${x === c ? 'aria-current="true"' : ''}><span><b>${esc(x.name)}</b><small>${x.id} · ${x.client}</small></span>${tchip(repResult(x), REP_TONE[repResult(x)])}</button>`).join('')}</div>
    <div class="rpg-f">
     ${field('Summary', ta({ id: 'repSum', v: repSummary(c) }), { hint: 'Shown under Remarks in the report' })}
     ${T.length ? field('Report format', `<select class="select" data-change="repTpl" data-id="${c.id}">${T.map(t => `<option value="${t.id}" ${t === tp ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`) : ''}
     ${field('PDF password', sel(['Candidate DOB (DDMMYYYY)', 'Client PIN', 'None (portal only)']))}
     <div class="rpg-ax"><b>Annexures</b><ol>${repAnnex(c).map(a => `<li>${esc(a)}</li>`).join('')}</ol></div>
    </div>
   </div>
   <div class="rpg-main">
    <div class="rpg-bar"><div><h3>${esc(c.name)}</h3><small>${repId(c)} · Version 1</small></div>${btn('Print or save PDF', { c: 'sm', ic: 'printer', act: 'repPrint', data: `data-id="${c.id}"` })}${btn('Send to checker', { c: 'sm primary', ic: 'send-horizontal', act: 'toChecker' })}</div>
    ${reportPaper(c)}</div></div>`;
}
ACT.selRep = el => { S.rep = +el.dataset.i; rerender(); };
ACT.repPrint = el => ftPrintHTML(repHTML(CANDS.find(c => c.id === el.dataset.id)));
document.addEventListener('input', e => { if (e.target.id !== 'repSum') return; const c = CANDS.find(x => x.id === $('.rp-fit')?.dataset.rep); if (c) { S.repSum[c.id] = e.target.value; repPaint(c); } });
ACT.repTpl = el => { S.repTpl[el.dataset.id] = el.value; repPaint(CANDS.find(c => c.id === el.dataset.id)); };
ACT.toChecker = () => toast('Sent to checker (maker-checker) · Manager / QC checker notified');
function repChecker() {
  const c = CANDS.find(x => x.group === 'Terminal');
  return `<div class="rpg"><div class="rpg-side"><div class="card-b"><h3>Checker review</h3><p class="muted small" style="margin:6px 0 14px">Maker: Karthik Rajan (CRT) · submitted 13:40</p><div class="col u-gap-2">${['Overall status matches the check results', 'Waived checks shown as waived', 'Annexures complete and in order', 'No internal remarks in client text', 'Correct report format and logo'].map(x => `<label class="check"><input type="checkbox" checked> ${x}</label>`).join('')}</div><div class="u-mt-14px">${field('Comments (if returning)', ta({ ph: 'Visible to the maker' }))}</div></div></div>
   <div class="rpg-main"><div class="rpg-bar"><div><h3>${esc(c.name)}</h3><small>${repId(c)} · Version 1</small></div>${btn('Return with comments', { c: 'sm', act: 'toastAct', data: 'data-m="Returned to maker with comments"' })}${btn('Approve & lock version', { c: 'sm primary', ic: 'lock', act: 'deliverDlg' })}</div>${reportPaper(c)}</div></div>`;
}
ACT.deliverDlg = () => modal('Deliver report', `<div class="callout ok u-mb-14px">${ic('lock')}<div>Version 1 locked · SHA-256 recorded.</div></div><div class="col u-gap-10px">${sw('Client portal (always on)', true)}${sw('Zoho Mail — password-protected PDF to report recipients', true)}${sw('Signed link + OTP (expires in 7 days)', false)}</div><div class="u-mt-14px">${field('Report recipients', inp({ v: 'hr.bgv@zentrix.example, rahul.menon@zentrix.example' }))}</div><div class="callout u-mt-14px">${ic('receipt-indian-rupee')}<div>Delivery is logged and an invoice line is created (8 checks + ₹1,200 pass-through).</div></div>`, { ok: 'Deliver now', onOk: () => toast('Report delivered · delivery logged · invoice line created') });
function repDelivered() {
  return table('repDel', { key: 'id', rows: CANDS.filter(c => c.group === 'Terminal'), open: 'openCand', cols: [{ k: 'id', l: 'Report', r: c => `<b class="mono small">RPT-${c.client}-0${c.id.slice(-3)}</b>` }, { k: 'name', l: 'Candidate', r: c => person(c.name, c.id) }, { k: 'client', l: 'Client', r: c => `<span class="tag">${c.client}</span>` }, { k: 'result', l: 'Result', r: c => gar(c.result) }, { k: 'ver', l: 'Version', r: () => 'v1', sort: false }, { k: 'ch', l: 'Channels', r: () => `<div class="row tight">${tchip('Portal', 'info')}${tchip('Zoho PDF', 'teal')}</div>`, sort: false }, { k: 'dl', l: 'Client downloads', r: c => `<span class="num">${c.id.charCodeAt(6) % 4}</span>`, sort: false }, { k: 'created', l: 'Delivered', r: c => `<span class="small">${fmtDs(dAdd(c.due, -2))}</span>`, sv: c => +c.created }] });
}
function repVersions() {
  return `<div class="card-b"><div class="timeline">${[['ok', 'RPT-ORH-0144 v2 delivered', 'Re-issue: candidate dispute upheld — address result corrected. v1 retained, marked superseded.', '22 Nov'], ['warn', 'RPT-MRB-0391 v2 in checker', 'Re-issue requested by client: add Form-16 annexure', '23 Nov'], ['', 'RPT-ZTX-0488 v1 → v2 draft', 'Template change (maker-checker approved)', 'Today']].map(([t, b, p, d]) => `<div class="tl ${t}"><div class="row between"><b>${b}</b><time>${d}</time></div><p>${p}</p></div>`).join('')}</div></div>`;
}

/* ---------- SLA ---------- */
VIEWS.sla = () => {
  const risk = active().filter(c => c.pct >= 70 && c.group !== 'Waiting on client').sort((a, b) => b.pct - a.pct);
  const lvl = p => p >= 120 ? ['L4 Director', 'bad'] : p >= 100 ? ['L3 Manager', 'bad'] : p >= 90 ? ['L2 Team Lead', 'warn'] : ['L1 Assignee', 'warn'];
  return `${head('SLA & escalations', 'Due dates are computed in working days and hours with state and client holiday calendars. Pauses need a reason and resuming extends the due date. The SLA clock is never reset by reassignment.', btn('Edit SLA rules', { ic: 'sliders-horizontal', act: 'slaRules' }))}
  <div class="grid g4 u-mb-gap">${[['L1', 'Assignee', 70, risk.filter(c => c.pct < 90).length], ['L2', 'Team Lead', 90, risk.filter(c => c.pct >= 90 && c.pct < 100).length], ['L3', 'Manager + account owner', 100, risk.filter(c => c.pct >= 100 && c.pct < 120).length], ['L4', 'Director', 120, risk.filter(c => c.pct >= 120).length]].map(([l, w, p, n], i) => `<div class="card kpi tone-${i < 2 ? 'warn' : 'bad'}"><div class="k-top"><span>${l} · ${w}</span><span class="k-ic">${ic(i < 2 ? 'bell' : 'siren')}</span></div><div class="k-val">${n}</div><div class="k-sub">Triggers at ${p}% of TAT</div></div>`).join('')}</div>
  <div class="grid g-main">
   ${table('slaRisk', { title: 'Escalated now', key: 'id', rows: risk, open: 'openCand', sort: 'pct', dir: -1, ps: 8, filters: [{ k: 'client', l: 'Client', opts: CLIENTS.map(c => c.code) }],
     cols: [{ k: 'name', l: 'Candidate', r: c => person(c.name, `${c.id} · ${c.client}`) }, { k: 'status', l: 'Status', r: c => chip(c.status) }, { k: 'pct', l: 'TAT used', r: c => sla(c.pct) }, { k: 'lvl', l: 'Level', r: c => tchip(...lvl(c.pct)), sv: c => c.pct }, { k: 'due', l: 'Due', r: c => `<span class="small nowrap">${fmtDs(c.due)}</span>`, sv: c => +c.due }, { k: 'exec', l: 'Owner', r: c => av(c.exec, 'sm') }] })}
   <div class="col u-gap-gap">${card('Check-level TAT', `<div class="tbl-wrap"><table class="t"><thead><tr><th>Check</th><th class="num">Working days</th></tr></thead><tbody>${[['Address (residential / business, physical / phone, neighbourhood)', '8–10'], ['Education (10th, 12th, UG, PG)', '8–10'], ['Employment', '8–10'], ['All other checks (ID, PAN, criminal, court, CIBIL, reference, gap, CV, database, drug, Form-16 …)', '3–5']].map(r => `<tr><td class="wrap small">${r[0]}</td><td class="num"><b>${r[1]}</b></td></tr>`).join('')}</tbody></table></div>`, { raw: false })}
   ${card('Paused clocks', `<div class="list u-bleed">${[['Insufficient — no response after Day 3', 5], ['On hold — client request', 1], ['Awaiting client clarification', 2], ['Candidate withdrew consent', 1]].map(([r, n]) => `<div class="li"><span class="li-ic pause">${ic('circle-pause', 'sm')}</span><div class="meta"><b class="u-wrap">${r}</b></div><b>${n}</b></div>`).join('')}</div>`)}</div>
  </div>
  <div class="grid g2 u-mt-gap">
   ${card('Holiday calendars', `<div class="tbl-wrap"><table class="t"><thead><tr><th>Date</th><th>Holiday</th><th>Applies to</th></tr></thead><tbody>${HOLIDAYS.map(h => `<tr><td class="nowrap">${h.d}</td><td>${h.n}</td><td>${tchip(h.scope, h.scope === 'All' ? '' : 'info')}</td></tr>`).join('')}</tbody></table></div>`, { act: btn('Add holiday', { c: 'xs', ic: 'plus' }) })}
   ${card('Breach reasons at closure', `<div class="fig sm"><canvas id="chBreach"></canvas></div>`, { sub: 'Mandatory reason captured when a breached case closes' })}
  </div>`;
};
const _sla = VIEWS.sla; VIEWS.sla = () => { chart('chBreach', () => ({ type: 'doughnut', data: { labels: ['Employer slow response', 'Institution delay', 'Field visit reschedule', 'Internal backlog', 'Client delay (not paused)'], datasets: [{ data: [38, 24, 14, 12, 12], backgroundColor: PAL(), borderColor: cssv('--surface'), borderWidth: 3 }] }, options: { cutout: '62%', plugins: { legend: { position: 'right', labels: { color: cssv('--ink-2') } } } } })); return _sla(); };
ACT.slaRules = () => modal('SLA rules', `<div class="form-grid">${field('SLA start event', sel(['Documents complete (batch created)', 'Candidate created', 'Consent granted']))}${field('Working week', sel(['Mon–Sat', 'Mon–Fri']))}${field('Working hours', inp({ v: '09:30 – 18:30 IST' }))}${field('Pending Documents counts toward TAT', sel(['No (configurable)', 'Yes']))}</div><h3 style="margin:16px 0 8px">Escalation thresholds</h3><div class="form-grid">${field('L1 · Assignee at', inp({ v: '70%' }))}${field('L2 · Team Lead at', inp({ v: '90%' }))}${field('L3 · Manager + account owner at', inp({ v: '100%' }))}${field('L4 · Director at', inp({ v: '120%' }))}</div>`, { size: 'lg', ok: 'Submit for approval', sub: 'Changes are maker-checker', onOk: () => toast('SLA rule change submitted for checker approval') });

/* ---------- MIS ---------- */
const MIS = {
  Operational: ['Client-wise candidates', 'Batch-wise candidates', 'Verification-wise candidates', 'Pending (ageing buckets)', 'Completed', 'Overdue', 'QC rejection', 'Document collection', 'Employment', 'Education', 'Insufficiency ageing', 'Third-party response ageing'],
  Performance: ['CRT performance', 'Data Entry performance', 'QC performance', 'Team Lead performance', 'Executive performance', 'User-wise errors', 'Repeated mistakes', 'Reassignments', 'Target achievement'],
  Business: ['Client-wise revenue', 'Verification-wise revenue', 'Total charges', 'Pending billing', 'Monthly revenue', 'Cost vs revenue', 'API usage cost', 'Client profitability', 'Pass-through recovery'],
  Compliance: ['Sensitive document access', 'Consent status', 'Retention due', 'Access review', 'Failed logins & security events'],
};
VIEWS.mis = () => {
  const t = S.tab.mis || 'Operational'; const r = S.tab.misR || MIS[t][0];
  return `${head('MIS reports', 'All reports support date, client, batch, user and check filters, Excel / PDF export, saved views and scheduled email. Built from hourly / nightly summary tables on the read replica.', `${btn('Schedule email', { ic: 'calendar', act: 'schedMis' })}${btn('Export Excel', { ic: 'file-spreadsheet', act: 'toastAct', data: 'data-m="Excel export started · bulk export alert sent to Super Admin"' })}${btn('Export PDF', { ic: 'printer', act: 'toastAct', data: 'data-m="PDF generated"' })}`)}
  <div class="card u-overflow-hidden">${tabs(Object.keys(MIS).map(k => [k, k, MIS[k].length]), t, 'mis', 'pad')}
  <div class="grid" style="grid-template-columns:minmax(200px,250px) minmax(0,1fr);gap:0" id="misGrid"><div class="u-divider-r"><div class="list">${MIS[t].map(x => `<div class="li" data-act="misR" data-v="${esc(x)}" style="cursor:pointer;padding:9px 16px;${x === r ? 'background:var(--accent-soft);color:var(--accent);font-weight:600' : ''}">${ic('chart-line', 'sm')}<span class="small">${x}</span></div>`).join('')}</div><div class="card-b"><div class="lbl-t u-mb-2">Saved views</div><div class="col u-gap-6px">${['Monday ops review', 'MRB weekly (client)', 'Month-end billing'].map(v => `<button class="btn sm ghost" style="justify-content:flex-start">${ic('star', 'sm')}${v}</button>`).join('')}</div></div></div>
  <div><div class="toolbar">${inp({ t: 'date', v: '2026-11-01' })}${inp({ t: 'date', v: '2026-11-24' })}${sel(['All clients', ...CLIENTS.map(c => c.name)], { c: '' })}${sel(['All batches', ...BATCHES.slice(0, 5).map(b => b.id)])}${sel(['All users', ...USERS.map(u => u.name)])}${sel(['All checks', ...CATALOG.map(c => c.name)])}<div class="grow"></div>${btn('Save view', { c: 'sm', ic: 'star', act: 'toastAct', data: 'data-m="View saved"' })}</div>
   <div class="card-b"><div class="row between u-mb-3"><h2>${esc(r)}</h2><span class="faint small">Refreshed 16:00 · nightly at 02:00</span></div><div class="fig"><canvas id="chMis"></canvas></div>${misTable(t)}</div></div></div></div>`;
};
function misTable(t) {
  if (t === 'Performance') return `<div class="tbl-wrap u-mt-4"><table class="t"><thead><tr><th>User</th><th>Role</th><th class="num">Items</th><th class="num">On-time %</th><th class="num">Errors</th><th class="num">Reassigned</th><th>Target</th></tr></thead><tbody>${USERS.filter(u => u.cap).slice(0, 8).map((u, i) => `<tr><td>${person(u.name)}</td><td class="small">${u.role}</td><td class="num">${u.load * 4 + 12}</td><td class="num">${88 + (i * 3) % 11}%</td><td class="num">${(i * 5) % 7}</td><td class="num">${i % 3}</td><td style="min-width:110px">${bar(70 + (i * 7) % 35, 70 + (i * 7) % 35 >= 95 ? 'ok' : 'warn')}</td></tr>`).join('')}</tbody></table></div>`;
  if (t === 'Business') return `<div class="tbl-wrap u-mt-4"><table class="t"><thead><tr><th>Client</th><th class="num">Revenue</th><th class="num">Pass-through</th><th class="num">Direct cost</th><th class="num">Margin</th></tr></thead><tbody>${INVOICES.map(i => { const cost = i.base * .38; return `<tr><td>${clientBy(i.client).name}</td><td class="num">${inr(i.base)}</td><td class="num">${inr(i.pass)}</td><td class="num">${inr(cost)}</td><td class="num"><b>${Math.round((i.base - cost) / i.base * 100)}%</b></td></tr>`; }).join('')}</tbody></table></div>`;
  if (t === 'Compliance') return `<div class="tbl-wrap u-mt-4"><table class="t"><thead><tr><th>Time</th><th>User</th><th>Event</th><th>Object</th><th>Reason</th></tr></thead><tbody>${AUDIT.filter(a => a.sens).map(a => `<tr><td class="small nowrap">${a.t}</td><td>${person(a.user)}</td><td class="mono small">${a.act}</td><td class="small">${a.obj}</td><td class="small">${a.reason || '—'}</td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="tbl-wrap u-mt-4"><table class="t"><thead><tr><th>Client</th><th class="num">0–3 d</th><th class="num">4–7 d</th><th class="num">8–10 d</th><th class="num">> 10 d</th><th class="num">Completed</th><th class="num">Overdue</th></tr></thead><tbody>${CLIENTS.slice(0, 7).map((c, i) => `<tr><td>${c.name}</td>${[8, 6, 4, 2, 21, 2].map((n, j) => `<td class="num">${(n + i * (j + 1)) % 17}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
ACT.misR = el => { S.tab.misR = el.dataset.v; rerender(); };
TAB_HANDLERS.mis = v => { S.tab.mis = v; S.tab.misR = MIS[v][0]; rerender(); };
const _mis = VIEWS.mis; VIEWS.mis = () => {
  const t = S.tab.mis || 'Operational';
  chart('chMis', () => t === 'Business' ? { type: 'bar', data: { labels: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'], datasets: [{ label: 'Revenue', data: [8.2, 8.9, 9.6, 10.4, 11.2, 9.8], backgroundColor: gbar(cssv('--accent'), cssv('--accent-3')), borderRadius: 8 }, { label: 'Cost', data: [3.1, 3.3, 3.6, 3.9, 4.2, 3.7], backgroundColor: cssv('--surface-3'), borderRadius: 8 }] }, options: { plugins: { legend: legend() }, scales: axes({ y: { ticks: { color: cssv('--ink-3'), callback: v => '₹' + v + 'L' } } }) } }
    : t === 'Performance' ? { type: 'radar', data: { labels: ['On-time', 'Throughput', 'Quality', 'First-pass', 'Calls', 'Reassign (inv)'], datasets: [{ label: 'Data Entry', data: [88, 76, 82, 90, 94, 70], borderColor: cssv('--accent'), backgroundColor: cssv('--accent') + '33' }, { label: 'Executives', data: [84, 88, 91, 86, 60, 80], borderColor: cssv('--teal'), backgroundColor: cssv('--teal') + '33' }] }, options: { plugins: { legend: legend() }, scales: { r: { grid: { color: cssv('--border') }, angleLines: { color: cssv('--border') }, pointLabels: { color: cssv('--ink-2') }, ticks: { display: false } } } } }
      : t === 'Compliance' ? { type: 'line', data: { labels: days14, datasets: [{ label: 'Sensitive views', data: series(42, 8), borderColor: cssv('--sq-blue-600'), backgroundColor: gfill(cssv('--sq-blue-600'), .25), fill: true, tension: .4, pointRadius: 0 }, { label: 'Unmask events', data: series(9, 3), borderColor: cssv('--sq-amber-600'), tension: .3, pointRadius: 0 }, { label: 'Failed logins', data: series(3, 2), borderColor: cssv('--bad'), tension: .3, pointRadius: 0 }] }, options: { plugins: { legend: legend() }, scales: axes() } }
        : { type: 'bar', data: { labels: CLIENTS.slice(0, 7).map(c => c.code), datasets: [['0–3 d', '--ok'], ['4–7 d', '--info'], ['8–10 d', '--warn'], ['> 10 d', '--bad']].map(([l, c], i) => ({ label: l, data: CLIENTS.slice(0, 7).map((_, j) => (3 + i * 2 + j * 3) % 11 + 1), backgroundColor: c === '--warn' ? cssv('--sq-amber-600') : cssv(c), borderRadius: 3 })) }, options: { plugins: { legend: legend() }, scales: axes({ stacked: true }) } });
  return _mis();
};
ACT.schedMis = () => modal('Schedule email', `<div class="form-grid">${field('Report', sel(Object.values(MIS).flat()))}${field('Frequency', sel(['Daily 09:00', 'Weekly Mon 09:00', 'Monthly 1st 09:00']))}${field('Format', sel(['Excel', 'PDF', 'Both']))}${field('Filters', sel(['Current view', 'Saved: Monday ops review']))}<div class="full">${field('Recipients', inp({ v: 'meena.r@voltechhr.in, ops@voltechhr.in' }))}</div></div>`, { ok: 'Schedule', onOk: () => toast('Scheduled email created') });

/* ---------- BILLING ---------- */
VIEWS.billing = () => `${head('Billing & costs', 'Delivered reports create invoice lines automatically. Pass-through costs (university fees, field, lab) are added per check, and the API cost meter tracks every provider call.', `${btn('Pricing by client', { ic: 'percent', act: 'go', data: 'data-r="clients"' })}${btn('Generate invoices', { c: 'primary', ic: 'receipt-indian-rupee', act: 'genInv' })}`)}
  <div class="grid g4 u-mb-gap">${kpi({ l: 'Revenue (MTD)', v: '₹9.8 L', ic: 'wallet', tr: 7.4, tone: 'ok' })}${kpi({ l: 'Pending billing', v: '₹2.1 L', ic: 'hourglass', tone: 'warn', s: '146 delivered checks' })}${kpi({ l: 'Pass-through recovered', v: '96.2%', ic: 'receipt-indian-rupee', tone: 'teal', s: '₹74,500 of ₹77,400' })}${kpi({ l: 'API cost (MTD)', v: '₹54,162', ic: 'server', tone: 'info', tr: 4, inv: true })}</div>
  <div class="grid g-main">${card('Client profitability', `<div class="fig"><canvas id="chProfit"></canvas></div>`, { sub: 'Revenue vs direct cost (incl. API & vendor) · Oct 2026' })}
   ${card('API cost meter', INTEGRATIONS.filter(i => i.calls.includes('₹')).map(i => { const v = +i.calls.split('₹')[1].replace(/,/g, ''); return `<div class="wl" style="grid-template-columns:minmax(120px,1.3fr) minmax(0,1.4fr) 72px"><span class="small"><b>${i.n}</b></span>${bar(v / 400, 'ok')}<span class="num small">${inr(v)}</span></div>`; }).join(''), { sub: 'Month to date' })}</div>
  <div class="u-mt-gap">${table('inv', { title: 'Invoices', key: 'no', rows: INVOICES, filters: [{ k: 'status', l: 'Status', opts: ['Draft', 'Sent', 'Paid', 'Overdue'] }, { k: 'client', l: 'Client', opts: CLIENTS.map(c => c.code) }],
    cols: [{ k: 'no', l: 'Invoice', r: i => `<b class="mono small">${i.no}</b>` }, { k: 'client', l: 'Client', r: i => clientBy(i.client).name }, { k: 'period', l: 'Period' }, { k: 'cands', l: 'Cands', cls: 'num' }, { k: 'checks', l: 'Checks', cls: 'num' }, { k: 'base', l: 'Check charges', r: i => inr(i.base), cls: 'num' }, { k: 'pass', l: 'Pass-through', r: i => inr(i.pass), cls: 'num' }, { k: 'gst', l: 'GST 18%', r: i => inr((i.base + i.pass) * .18), cls: 'num', sort: false }, { k: 'tot', l: 'Total', r: i => `<b>${inr((i.base + i.pass) * 1.18)}</b>`, cls: 'num', sv: i => i.base + i.pass }, { k: 'status', l: 'Status', r: i => tchip(i.status, { Paid: 'ok', Overdue: 'bad', Sent: 'info', Draft: '' }[i.status]) }, { k: 'due', l: 'Due', r: i => `<span class="small nowrap">${i.due}</span>` }] })}</div>
  <div class="u-mt-gap">${card('Pass-through lines (auto-added)', `<div class="tbl-wrap"><table class="t"><thead><tr><th>Candidate</th><th>Check</th><th>Payee</th><th class="num">Amount</th><th>Evidence</th><th>Invoice</th></tr></thead><tbody>${PASS_THRU.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="small">${r[2]}</td><td class="num">${inr(r[3])}</td><td>${tchip(r[4], 'info')}</td><td>${r[5] === 'Pending' ? tchip('Pending', 'warn') : `<span class="mono small">${r[5]}</span>`}</td></tr>`).join('')}</tbody></table></div>`, { raw: false })}</div>`;
const _bill = VIEWS.billing; VIEWS.billing = () => { chart('chProfit', () => ({ type: 'bar', data: { labels: INVOICES.map(i => i.client), datasets: [{ label: 'Revenue', data: INVOICES.map(i => i.base + i.pass), backgroundColor: gbar(cssv('--accent'), cssv('--accent-3')), borderRadius: 8 }, { label: 'Direct cost', data: INVOICES.map(i => Math.round(i.base * .38 + i.pass)), backgroundColor: cssv('--sq-navy'), borderRadius: 8 }] }, options: { plugins: { legend: legend() }, scales: axes({ y: { ticks: { color: cssv('--ink-3'), callback: v => '₹' + (v / 1000) + 'k' } } }) } })); return _bill(); };
ACT.genInv = () => modal('Generate invoices', `<div class="form-grid">${field('Billing cycle', sel(['Monthly — Nov 2026', 'Fortnightly — 16–30 Nov', 'Weekly — Wk 47']))}${field('Clients', sel(['All due this cycle (5)', ...CLIENTS.map(c => c.name)]))}</div><div class="callout u-mt-3">${ic('info')}<div>Includes delivered checks, stopped checks (partial billing) and pass-through lines. GST place of supply from client state.</div></div>`, { ok: 'Generate drafts', onOk: () => toast('5 draft invoices generated') });

/* ================= VIEWS 4: clients, catalogue, vendors, users, audit, settings ================= */
VIEWS.clients = () => `${head('Clients', 'Client master with contacts & email mapping, contract & SLA, billing and reporting rules. Intake is blocked when the DPA is absent (configurable). Client code is locked after the first candidate.', btn('New client', { c: 'primary', ic: 'plus', act: 'newClient' }))}
 <div class="grid g4 u-mb-gap">${kpi({ l: 'Active clients', v: CLIENTS.filter(c => c.status === 'Active').length, ic: 'building-2', tone: 'ok' })}${kpi({ l: 'Prospects', v: 1, ic: 'target', tone: 'info' })}${kpi({ l: 'On hold', v: 1, ic: 'circle-pause', tone: 'pause' })}${kpi({ l: 'Renewals ≤ 60 days', v: 2, ic: 'calendar', tone: 'warn' })}</div>
 ${table('clients', { key: 'code', rows: CLIENTS, open: 'openClient', filters: [{ k: 'status', l: 'Status', opts: ['Prospect', 'Active', 'On Hold', 'Terminated'] }, { k: 'industry', l: 'Industry', opts: [...new Set(CLIENTS.map(c => c.industry))] }],
  cols: [{ k: 'name', l: 'Client', r: c => `<div class="person"><span class="avatar sm" style="background:${c.color}">${c.code}</span><div><b>${c.name}</b><small>${c.industry} · ${c.state}</small></div></div>` }, { k: 'status', l: 'Status', r: c => tchip(c.status, { Active: 'ok', Prospect: 'info', 'On Hold': 'pause', Terminated: 'bad' }[c.status]) }, { k: 'spoc', l: 'SPOC', r: c => `<span class="small">${c.spoc}</span>` }, { k: 'pkg', l: 'Packages', r: c => c.pkg.map(p => `<span class="tag">${p}</span>`).join(' ') || '<span class="faint small">—</span>', sort: false }, { k: 'tat', l: 'Default TAT', r: c => `${c.tat} d`, cls: 'num' }, { k: 'active', l: 'Active cands', cls: 'num' }, { k: 'dpa', l: 'DPA', r: c => c.dpa ? tchip('Signed', 'ok') : tchip('Missing — intake blocked', 'bad') }, { k: 'msa', l: 'MSA period', r: c => `<span class="small">${c.msa}</span>` }] })}`;
S.clTab = 'identity';
ACT.openClient = el => { S.client = el.dataset.id; S.clTab = 'identity'; clientDrawer(); };
function clientDrawer() {
  const c = clientBy(S.client) || CLIENTS[0]; const t = S.clTab;
  const sec = {
    identity: `<div class="form-grid">${field('Company name', inp({ v: c.name }), { req: true })}${field('Client code', `<div class="row nowr">${inp({ v: c.code, ro: true })}${ic('lock', 'sm')}</div>`, { hint: 'Used in batch & report numbers · locked after first candidate' })}${field('Industry', sel(['IT Services', 'Banking / BFSI', 'Logistics', 'Healthcare', 'Retail', 'Fintech', 'BPO / ITES', 'Manufacturing'], { v: c.industry }))}${field('Status', sel(['Prospect', 'Active', 'On Hold', 'Terminated'], { v: c.status }))}</div>`,
    billing: `<div class="form-grid">${field('Registered address', ta({ v: '4th Floor, Tech Park, Outer Ring Road' }), { full: true })}${field('State (GST place of supply)', sel(['Tamil Nadu', 'Karnataka', 'Kerala', 'Telangana', 'Maharashtra'], { v: c.state }))}${field('GSTIN', `<div class="row nowr">${inp({ v: c.gstin })}${tchip('API ✓', 'ok')}</div>`)}${field('PAN', inp({ v: c.pan }))}${field('Payment terms', sel(['Advance', 'Net 15', 'Net 30', 'Net 45'], { v: c.terms }))}${field('Invoice cycle', sel(['Weekly', 'Fortnightly', 'Monthly'], { v: c.cycle }))}${field('PO numbers', inp({ v: 'PO-2026-0081, PO-2026-0112' }))}</div>`,
    contacts: `<div class="tbl-wrap card" style="box-shadow:none;margin-bottom:14px"><table class="t"><thead><tr><th>Name</th><th>Type</th><th>Email</th><th>Phone</th></tr></thead><tbody>${[[c.spoc, 'SPOC'], ['Escalation Head', 'Escalation'], ['Accounts Payable', 'Billing'], ['HR Ops', 'Report recipient']].map(([n, t]) => `<tr><td>${n}</td><td>${tchip(t, 'info')}</td><td class="small">${n.split(' ')[0].toLowerCase()}@${c.domains[0]}</td><td class="small">+91 98•• ••${c.code.charCodeAt(1)}</td></tr>`).join('')}</tbody></table></div><div class="form-grid">${field('Mapped sender emails', inp({ v: c.email }), { hint: 'Matched by exact address first' })}${field('Approved domains', inp({ v: c.domains.join(', ') }), { hint: 'Unique across clients · free-mail by exact address only' })}</div>`,
    contract: `<div class="form-grid">${field('MSA / SOW', inp({ v: c.msa }))}${field('Renewal reminder', sel(['60 days before', '30 days before', '90 days before']))}${field('DPA', `<div class="row nowr">${c.dpa ? tchip('DPA_v3_signed.pdf', 'ok') : tchip('Missing', 'bad')}${btn('Upload', { c: 'xs' })}</div>`)}${field('Block intake without DPA', sel(['Yes (default)', 'No']))}${field('Retention period', sel(['2 years', '3 years', '5 years', '7 years'], { v: c.retention }))}${field('Default TAT (working days)', inp({ v: c.tat }))}${field('SLA start event', sel(['Documents complete (batch created)', 'Candidate created']))}${field('Working days', sel(['Mon–Sat', 'Mon–Fri']))}${field('Client holidays', inp({ v: c.code === 'MRB' ? 'Maharashtra calendar' : 'Tamil Nadu calendar' }))}${field('Escalation contacts', inp({ v: 'Escalation Head, Account Owner' }))}${field('Batch on-time threshold', inp({ v: '90%' }))}${field('Gap threshold', inp({ v: '90 days' }))}</div><h3 style="margin:16px 0 8px">Per-check TAT & pricing</h3><div class="tbl-wrap card u-no-shadow"><table class="t"><thead><tr><th>Check</th><th class="num">TAT</th><th class="num">Price</th><th>Pass-through</th></tr></thead><tbody>${CATALOG.slice(0, 8).map(k => `<tr><td>${k.name}</td><td class="num">${k.tat}</td><td class="num">${inr(k.price * (c.code === 'MRB' ? 1.1 : 1))}</td><td>${k.cat === 'Education' || k.cat === 'Address' ? tchip('At actuals', 'info') : '<span class="faint">—</span>'}</td></tr>`).join('')}</tbody></table></div>`,
    reporting: `<div class="form-grid">${field('Report template', sel(['Corporate Blue v3', 'BFSI Strict v2', 'Standard v4'], { v: c.template }), { hint: 'Template change is maker-checker' })}${field('Logo', `<div class="dropzone" style="padding:12px">${ic('upload', 'sm')} Upload logo (PNG/SVG)</div>`)}${field('Colour rules', sel(['Green / Amber / Red (default)', 'Clear / Discrepancy only']))}${field('PDF password policy', sel(['Candidate DOB (DDMMYYYY)', 'Client PIN', 'None (portal only)']))}${field('Delivery channel', sel(['Portal + Zoho Mail password PDF', 'Portal only', 'Signed link + OTP']))}${field('Client users may download', sel(['Client Admin only', 'All client users']))}</div>`,
    onboarding: `<div class="col u-gap-2">${[['MSA signed', true], ['DPA signed & uploaded', c.dpa], ['Report template configured', c.template !== '—'], ['Pricing & packages approved', c.pkg.length > 0], ['Sender emails & domains mapped', true], ['Holiday calendar assigned', true], ['Client admin user invited (MFA)', c.status === 'Active']].map(([l, ok]) => `<div class="doc-tile" style="align-items:center;padding:10px 12px"><span class="li-ic ${ok ? 'ok' : 'warn'}">${ic(ok ? 'check' : 'clock', 'sm')}</span><span class="grow small">${l}</span>${ok ? tchip('Done', 'ok') : btn('Complete', { c: 'xs' })}</div>`).join('')}</div>`,
  }[t];
  drawer(`${c.name}`, `<div class="row tight u-mb-3"><span class="avatar" style="background:${c.color}">${c.code}</span>${tchip(c.status, { Active: 'ok', Prospect: 'info', 'On Hold': 'pause' }[c.status])}${c.dpa ? tchip('DPA ✓', 'ok') : tchip('DPA missing', 'bad')}<span class="faint small">${c.active} active candidates</span></div>${tabs([['identity', 'Identity'], ['billing', 'Address & billing'], ['contacts', 'Contacts & email'], ['contract', 'Contract & SLA'], ['reporting', 'Reporting'], ['onboarding', 'Onboarding']], t, 'cl')}<div style="padding-top:16px">${sec}</div>`, { wide: true, sub: `${c.industry} · ${c.state}`, foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="saveClient">Save changes</button>` });
}
TAB_HANDLERS.cl = v => { S.clTab = v; clientDrawer(); };
ACT.saveClient = () => { closeAll(); toast('Client saved · reporting/permission changes sent for checker approval'); };
ACT.newClient = () => { const steps = ['Identity', 'Address & billing', 'Contacts & email', 'Contract & SLA', 'Reporting']; modal('New client', `<div class="steps u-mb-4">${steps.map((s, i) => `<span class="${i === 0 ? 'on' : ''}">${i + 1}. ${s}</span>`).join('')}</div><div class="form-grid">${field('Company name', inp({ req: true, ph: 'Legal entity name' }), { req: true })}${field('Client code', inp({ req: true, ph: '3 letters, e.g. ACM' }), { req: true, hint: 'Unique · locked after first candidate' })}${field('Industry', sel(['IT Services', 'Banking / BFSI', 'Logistics', 'Healthcare', 'Retail', 'Manufacturing']))}${field('Status', sel(['Prospect', 'Active']))}${field('GSTIN', inp({ ph: '15-character GSTIN' }), { hint: 'Format + API check' })}${field('Primary contact email', inp({ t: 'email' }))}</div>`, { size: 'lg', ok: 'Continue', onOk: () => toast('Client created as Prospect · complete onboarding checklist') }); };

/* ---------- CATALOGUE ---------- */
/* Check masters grouped by verification team (a check shared by two teams is listed under both) */
const catTeam = id => CHECK_TEAMS.find(x => x.id === id);
function catRows(list, teamId) {
  return list.map(k => { const also = k.teams.filter(x => x !== teamId).map(x => catTeam(x).name);
    return `<tr><td data-l="Check"><b>${k.name}</b>${also.length ? `<div class="cat-also">${ic('users', 'sm')}Also: ${also.join(', ')}</div>` : ''}</td><td data-l="Category">${tchip(k.cat, 'info')}</td><td data-l="TAT" class="num">${k.tat}</td><td data-l="Company price" class="num">${inr(k.price)}</td><td data-l="Client price" class="num">${k.min ? inr(k.min) : '<span class="faint">—</span>'}</td><td data-l="Cost" class="num">${inr(k.cost)}</td><td data-l="Docs" class="wrap small">${k.docs}</td><td data-l="Route" class="wrap small">${k.route}</td><td data-l="Form">${catFormCell(k.code)}</td><td data-l="" class="cat-act"><button class="btn xs" data-act="catEdit" data-code="${k.code}" title="Edit ${esc(k.name)}" aria-label="Edit ${esc(k.name)}">${ic('pencil', 'sm')}Edit</button></td></tr>`; }).join('');
}
function catTeamView() {
  const f = S.tab.catTeam || 'all', groups = CHECK_TEAMS.map(t => ({ ...t, list: CATALOG.filter(k => k.teams.includes(t.id)).sort((x, y) => x.teams.length - y.teams.length) }));   // team's own checks first, shared ones after
  const none = CATALOG.filter(k => !k.teams.length);
  if (none.length) groups.push({ id: 'none', name: 'Not assigned to a team', ic: 'circle-help', d: 'Pick a team for these checks so they are routed to the right verifiers', list: none });
  const shown = f === 'all' ? groups : groups.filter(g => g.id === f);
  const head = '<thead><tr><th>Check</th><th>Category</th><th class="num">TAT (wd)</th><th class="num">Company price</th><th class="num">Client price</th><th class="num">Avg cost</th><th>Required documents</th><th>Route</th><th>Data-entry form</th><th><span class="sr-only">Actions</span></th></tr></thead>';
  return `<div class="cat-teams"><div class="cat-tf" role="tablist" aria-label="Team">${[['all', 'All teams', CATALOG.length], ...groups.map(g => [g.id, g.name.replace(' Team', ''), g.list.length])].map(([id, l, n]) => `<button type="button" role="tab" class="${f === id ? 'on' : ''}" aria-selected="${f === id}" data-act="catTeam" data-v="${id}">${l}<em>${n}</em></button>`).join('')}</div>`
   + shown.map(g => `<section class="cat-team ${g.id === 'none' ? 'warn' : ''}"><header><span class="cat-ti">${ic(g.ic, 'sm')}</span><div><h3>${g.name}</h3><small>${g.d}</small></div><span class="cat-tn">${g.list.length} check${g.list.length === 1 ? '' : 's'}</span></header><div class="tbl-wrap"><table class="t stack-sm">${head}<tbody>${catRows(g.list, g.id)}</tbody></table></div></section>`).join('') + '</div>';
}
ACT.catTeam = el => { S.tab.catTeam = el.dataset.v; rerender(); };
/* ---------- New check type · New / edit package (Verification catalogue) ----------
   Saved per browser in sq.catalog.v1 (custom checks + every package), loaded right after PACKAGES. */
const CAT_KEY = 'sq.catalog.v1';
function catSave() { ckArrange(); try { SQ_STORE.setItem(CAT_KEY, JSON.stringify({ v: 1, checks: CATALOG.filter(k => k.custom), edits: Object.fromEntries(CATALOG.filter(k => !k.custom && k.edited).map(k => [k.code, { name: k.name, cat: k.cat, teams: k.teams, tat: k.tat, tatd: k.tatd, price: k.price, min: k.min, cost: k.cost, docs: k.docs, route: k.route }])), packages: PACKAGES })); } catch (e) { toast('Could not save — browser storage is full', 'bad'); } }
const catCats = () => [...new Set(CATALOG.map(k => k.cat))];
const catCodeFrom = n => (String(n).toUpperCase().match(/[A-Z0-9]+/g) || []).filter(w => !['CHECK', 'VERIFICATION', 'AND', 'THE', 'OF'].includes(w)).map(w => w.length > 4 ? w.slice(0, 4) : w).join('').slice(0, 8);
const catErr = (id, msg) => { const el = $('#' + id); if (!el) return; const f = el.closest('.field'); f.querySelectorAll('.err').forEach(x => x.remove()); if (msg) { f.insertAdjacentHTML('beforeend', `<span class="err">${msg}</span>`); el.style.borderColor = 'var(--bad)'; el.addEventListener('input', () => { el.style.borderColor = ''; f.querySelectorAll('.err').forEach(x => x.remove()); }, { once: true }); } };

/* New check type · Edit check master (same form) */
ACT.catNew = () => catCheckForm(null);
ACT.catEdit = el => { const k = catBy(el.dataset.code); if (k) catCheckForm(k); };
function catCheckForm(k) {
  const forms = typeof ftStore === 'function' ? ckTplSort(ftStore().list.filter(t => t.status === 'Active' && t.purpose === 'Verification')) : [];
  const team = S.tab.catTeam && S.tab.catTeam !== 'all' && S.tab.catTeam !== 'none' ? S.tab.catTeam : '';
  const [t1, t2] = k ? String(k.tat).split(/[–-]/).map(x => x.trim()) : ['3', '5'];
  const linked = k ? (catForms(k.code)[0] || {}).id || '' : '';
  S.catEdit = k ? k.code : null;
  modal(k ? `Edit check · ${esc(k.name)}` : 'New check type', `<div class="form-grid">
    <div class="full">${field('Check name', inp({ id: 'nkName', req: true, v: k ? k.name : '', ph: 'e.g. Bank statement check' }), { req: true })}</div>
    ${field('Code', `<input class="input mono" id="nkCode" maxlength="8" placeholder="e.g. BANK" ${k ? `value="${esc(k.code)}" readonly` : 'data-auto="1"'} style="text-transform:uppercase">`, { req: true, hint: k ? 'Fixed — packages, cases and reports refer to this code' : '2–8 letters or digits · unique · used in packages and reports' })}
    ${field('Category', sel([...catCats().map(c => [c, c]), ['__new', 'New category…']], { id: 'nkCat', v: k ? k.cat : 'Employment', attr: 'data-change="catCatChg"' }) + `<input class="input u-mt-2" id="nkCatNew" placeholder="Category name" hidden>`)}
    <div class="full">${field('Verification team', `<div class="nk-teams">${CHECK_TEAMS.map(t => `<label class="nk-team"><input type="checkbox" value="${t.id}" ${(k ? k.teams.includes(t.id) : t.id === team) ? 'checked' : ''}><span>${ic(t.ic, 'sm')}<b>${t.name}</b><small>${t.d}</small></span></label>`).join('')}</div>`, { req: true, hint: 'Pick two teams when both handle it (like Reference or Gap)' })}</div>
    ${field('TAT from (working days)', inp({ id: 'nkTat1', t: 'number', v: t1 || '' }), { req: true })}${field('TAT to (working days)', inp({ id: 'nkTat2', t: 'number', v: t2 || t1 || '' }), { req: true })}
    ${field('Company price (₹)', amtInp({ id: 'nkPrice', v: k ? String(k.price) : '' }), { req: true, hint: 'Our standard price for this check' })}${field('Client price (₹)', amtInp({ id: 'nkMin', v: k && k.min ? String(k.min) : '' }), { req: true, hint: 'The lowest price a client can be billed for this check' })}
    ${field('Average cost (₹)', amtInp({ id: 'nkCost', v: k ? String(k.cost || '') : '' }))}<div></div>
    <div class="full">${field('Required documents', inp({ id: 'nkDocs', v: k && k.docs !== '—' ? k.docs : '', ph: 'e.g. Last 6 months bank statement' }))}</div>
    <div class="full">${field('Verification route', inp({ id: 'nkRoute', v: k && k.route !== '—' ? k.route : '', ph: 'e.g. Bank email / branch visit' }))}</div>
    <div class="full">${field('Data-entry form', sel([['', 'None — set up later'], ...forms.map(t => [t.id, `${t.name} (${t.code})`])], { id: 'nkForm', v: linked }), { hint: 'The form the data-entry team fills for this check. You can also create one from Form Templates later.' })}</div>
  </div>`, { size: 'lg', sub: k ? `${esc(k.code)} · changes apply to new cases and packages; existing cases keep what was agreed.` : 'Adds a check master. It can then be used in packages and gets its own data-entry form.', foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="catNewSave">${ic('check', 'sm')}${k ? 'Save changes' : 'Add check'}</button>` });
}
ACT.catCatChg = el => { const n = $('#nkCatNew'); if (n) { n.hidden = el.value !== '__new'; if (!n.hidden) n.focus(); } };
document.addEventListener('input', e => {
  if (e.target.id === 'nkName') { const c = $('#nkCode'); if (c && c.dataset.auto === '1') c.value = catCodeFrom(e.target.value); }
  else if (e.target.id === 'nkCode' && !e.target.readOnly) { e.target.dataset.auto = ''; e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }
});
/* link a check code to a data-entry form (and unlink it from any other) */
function catLinkForm(code, fid) {
  if (typeof ftStore !== 'function') return;
  ftStore().list.forEach(t => { if (t.id !== fid && t.services.includes(code)) { t.services = t.services.filter(x => x !== code); t.assign = t.assign.filter(a => a.service !== code); } });
  const t = fid ? ftBy(fid) : null;
  if (t && !t.services.includes(code)) { t.services.push(code); t.assign.push({ id: ftUid('as'), client: '*', service: code, pkg: '', purpose: t.purpose, role: '', ver: 'live', def: true, mand: true, order: t.assign.length + 1, active: true }); }
  ftSave();
}
ACT.catNewSave = () => {
  const edit = S.catEdit ? catBy(S.catEdit) : null;
  const name = $('#nkName').value.trim().replace(/\s+/g, ' '), code = edit ? edit.code : $('#nkCode').value.trim().toUpperCase();
  const catSel = $('#nkCat').value, cat = catSel === '__new' ? $('#nkCatNew').value.trim() : catSel;
  const teams = $$('.nk-teams input:checked').map(x => x.value), t1 = +$('#nkTat1').value, t2 = +$('#nkTat2').value;
  const price = Number(amtRaw($('#nkPrice').value)) || 0, cost = Number(amtRaw($('#nkCost').value)) || 0, min = Number(amtRaw($('#nkMin').value)) || 0;   // numbers, so package totals add up
  let bad = 0; const no = (id, msg) => { catErr(id, msg); bad++; };
  ['nkName', 'nkCode', 'nkTat2', 'nkPrice', 'nkMin'].forEach(id => catErr(id, ''));
  if (!name) no('nkName', 'Enter the check name');
  else if (CATALOG.some(k => k !== edit && k.name.toLowerCase() === name.toLowerCase())) no('nkName', 'A check with this name already exists');
  if (!edit) { if (!/^[A-Z0-9]{2,8}$/.test(code)) no('nkCode', '2–8 letters or digits'); else if (catBy(code)) no('nkCode', `${code} is already used by ${esc(catBy(code).name)}`); }
  if (catSel === '__new' && !cat) { toast('Enter the new category name', 'warn'); bad++; }
  if (!teams.length) { toast('Pick at least one verification team', 'warn'); bad++; }
  if (!(t1 > 0) || !(t2 >= t1)) no('nkTat2', '“To” must be at least “From”');
  if (!(price > 0)) no('nkPrice', 'Enter the company price');
  if (!(min > 0)) no('nkMin', 'Enter the client price');
  else if (price > 0 && min > price) no('nkMin', `Cannot be more than the company price (${inr(price)})`);
  if (bad) return;
  const vals = { name, cat, teams, tat: t1 === t2 ? `${t1}` : `${t1}–${t2}`, tatd: t2, price, min, cost: cost || 0, docs: $('#nkDocs').value.trim() || '—', route: $('#nkRoute').value.trim() || '—' };
  let changed = [];
  if (edit) {
    const L = { name: 'name', cat: 'category', tat: 'TAT', price: 'company price', min: 'client price', cost: 'avg cost', docs: 'documents', route: 'route' };
    changed = Object.keys(L).filter(f => String(edit[f]) !== String(vals[f])).map(f => L[f]);
    if (edit.teams.join() !== teams.join()) changed.push('team');
    Object.assign(edit, vals); if (!edit.custom) edit.edited = true;
  } else CATALOG.push({ code, ...vals, custom: true });
  const fid = $('#nkForm').value, was = edit ? (catForms(code)[0] || {}).id || '' : '';
  if (fid !== was) { catLinkForm(code, fid); changed.push('data-entry form'); }
  catSave();
  closeAll(); S.catEdit = null; S.tab.cat = 'checks'; if (!edit) S.tab.catTeam = teams.length === 1 ? teams[0] : 'all'; else if (S.tab.catTeam && S.tab.catTeam !== 'all' && !teams.includes(S.tab.catTeam)) S.tab.catTeam = 'all'; rerender();
  toast(edit ? (changed.length ? `${esc(name)} updated · ${changed.join(', ')}` : 'No changes to save') : `${esc(name)} (${code}) added to ${teams.map(x => catTeam(x).name).join(' and ')}`);
  setTimeout(() => { const row = [...document.querySelectorAll('.cat-team td[data-l=Code]')].find(td => td.textContent === code); if (row) { row.parentElement.classList.add('flash'); row.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 80);
};

/* New / edit package */
function catPkgForm(name) {
  const codes = name ? PACKAGES[name] || [] : [], have = new Set(codes), emp = codes.filter(c => c === 'EMP').length || 1;
  const groups = CHECK_TEAMS.map(t => ({ ...t, list: CATALOG.filter(k => k.teams[0] === t.id) }));
  const none = CATALOG.filter(k => !k.teams.length); if (none.length) groups.push({ id: 'none', name: 'Not assigned to a team', ic: 'circle-help', list: none });
  S.catPkg = { orig: name || null };
  modal(name ? `Edit package · ${esc(name)}` : 'New package', `<div class="form-grid">
    <div class="full">${field('Package name', inp({ id: 'pkName', v: name || '', req: true, ph: 'e.g. IT Mid-level' }), { req: true })}</div>
    <div class="full"><div class="pk-sum" id="pkSum"></div></div>
    <div class="full">${field('Checks in this package', `<div class="pk-groups">${groups.map(g => `<section class="pk-g"><header>${ic(g.ic, 'sm')}<b>${g.name}</b><button type="button" class="cf-link" data-act="pkAll" data-g="${g.id}">Select all</button></header><div class="pk-list">${g.list.map(k => `<label class="pk-o"><input type="checkbox" value="${k.code}" data-g="${g.id}" ${have.has(k.code) ? 'checked' : ''}><span><b>${esc(k.name)}</b><small>${k.code} · ${inr(k.price)} · ${k.tat} wd</small></span>${k.code === 'EMP' ? `<input class="input pk-n" type="number" min="1" max="6" value="${emp}" title="How many employers to verify" aria-label="Number of employments">` : ''}</label>`).join('')}</div></section>`).join('')}</div>`, { req: true, hint: 'Employment can be counted more than once — set how many employers to verify.' })}</div>
  </div>`, { size: 'lg', sub: 'A package is the set of checks ordered for a candidate. Its price and TAT come from the check masters.', foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="catPkgSave">${ic('check', 'sm')}${name ? 'Save package' : 'Create package'}</button>` });
  catPkgSum();
}
const catPkgCodes = () => { const out = []; $$('.pk-list input[type=checkbox]:checked').forEach(x => { const n = x.value === 'EMP' ? Math.max(1, Math.min(6, +($('.pk-n')?.value || 1))) : 1; for (let i = 0; i < n; i++) out.push(x.value); }); return out; };
function catPkgSum() {
  const s = $('#pkSum'); if (!s) return; const codes = catPkgCodes();
  const price = codes.reduce((a, c) => a + catBy(c).price, 0), tat = codes.length ? Math.max(...codes.map(c => catBy(c).tatd)) : 0;
  s.innerHTML = `<div><small>Checks</small><b>${codes.length}</b></div><div><small>Package price</small><b>${inr(price)}</b></div><div><small>Max TAT</small><b>${tat ? `${tat} wd` : '—'}</b></div><div class="grow"><small>Teams involved</small><b class="pk-teams">${[...new Set(codes.flatMap(c => catBy(c).teams))].map(t => catTeam(t).name.replace(' Team', '')).join(' · ') || '—'}</b></div>`;
}
document.addEventListener('change', e => { if (e.target.closest && e.target.closest('.pk-groups')) catPkgSum(); });
document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('pk-n')) catPkgSum(); });
ACT.pkAll = el => { const box = $$(`.pk-list input[data-g="${el.dataset.g}"]`), all = box.every(x => x.checked); box.forEach(x => x.checked = !all); el.textContent = all ? 'Select all' : 'Clear'; catPkgSum(); };
ACT.catPkgNew = () => catPkgForm(null);
ACT.catPkgEdit = el => catPkgForm(el.dataset.p);
ACT.catPkgSave = () => {
  const name = $('#pkName').value.trim().replace(/\s+/g, ' '), codes = catPkgCodes(), orig = S.catPkg && S.catPkg.orig;
  catErr('pkName', '');
  if (!name) return catErr('pkName', 'Enter the package name');
  if (Object.keys(PACKAGES).some(p => p.toLowerCase() === name.toLowerCase() && p !== orig)) return catErr('pkName', 'A package with this name already exists');
  if (!codes.length) { toast('Tick at least one check', 'warn'); return; }
  if (orig && orig !== name) { delete PACKAGES[orig]; CLIENTS.forEach(c => { c.pkg = c.pkg.map(p => p === orig ? name : p); }); }
  PACKAGES[name] = codes; catSave();
  closeAll(); S.tab.cat = 'packages'; rerender();
  toast(`${esc(name)} ${orig ? 'saved' : 'created'} · ${codes.length} checks · ${inr(codes.reduce((a, c) => a + catBy(c).price, 0))}`);
};

/* each check's data-entry form = the active Form Template linked to the check (Form Templates → Assignments) */
const catForms = code => typeof ftStore === 'function' ? ftStore().list.filter(t => t.status === 'Active' && (t.services || []).includes(code)) : [];
function catFormCell(code) {
  const f = catForms(code);
  if (!f.length) return `<button class="btn xs" data-act="catFormNew" data-code="${code}">${ic('plus', 'sm')}Set up form</button>`;
  return f.map(t => `<button class="btn xs ghost" data-act="catFormOpen" data-id="${t.id}" title="Open ${esc(t.name)} in Form Templates">${ic('file-text', 'sm')}${esc(t.name)} <span class="faint">· ${ftFieldsOf(t.data, t.fmt).length} fields</span></button>`).join('');
}
ACT.catFormOpen = el => { try { sessionStorage.setItem('sq.ft.open', el.dataset.id); } catch (e) { } go('forms'); };
ACT.catFormNew = el => { const k = catBy(el.dataset.code); go('forms'); setTimeout(() => ftCreateDetails({ fmt: 'standard', vt: k.code === 'COURT' ? 'Court Records' : k.cat }), 120); };

VIEWS.catalogue = () => {
  const t = S.tab.cat === 'packages' ? 'packages' : 'checks';
  return `${head('Verification catalogue', 'Check masters grouped by verification team — Address, Employment, Education and Checks — with TAT, required documents, default pricing and each check\'s data-entry form; and packages that compute a candidate checklist.', (t === 'packages' ? btn('New package', { c: 'primary', ic: 'plus', act: 'catPkgNew' }) : btn('New check type', { c: 'primary', ic: 'plus', act: 'catNew' })))}
  <div class="card u-overflow-hidden">${tabs([['checks', 'Check masters', CATALOG.length], ['packages', 'Packages', Object.keys(PACKAGES).length]], t, 'cat', 'pad')}
  ${t === 'checks' ? catTeamView()
      : `<div class="card-b"><div class="grid g3">${Object.entries(PACKAGES).map(([p, codes]) => `<div class="check-card"><div class="row between"><h3>${p}</h3><b>${inr(codes.reduce((a, c) => a + catBy(c).price, 0))}</b></div><p class="faint small">${codes.length} checks · max TAT ${Math.max(...codes.map(c => catBy(c).tatd))} wd</p><div class="row tight">${ckSort(codes).map(c => `<span class="tag">${catBy(c).name.replace(' verification', '').replace('Education – ', 'Edu ')}</span>`).join('')}</div><div class="row end">${btn('Edit', { c: 'xs', ic: 'pencil', act: 'catPkgEdit', data: `data-p="${esc(p)}"` })}</div></div>`).join('')}</div></div>`}</div>`;
};

/* ---------- VENDORS ---------- */
/* Vendor Master: js/v2-vendors.js */

/* ---------- USERS & ROLES: js/v2-usermgmt.js, js/v2-users.js, js/v2-rbac.js ---------- */

/* ---------- AUDIT & COMPLIANCE ---------- */
VIEWS.audit = () => {
  const t = S.tab.audit || 'log';
  return `${head('Audit & compliance', 'Every sensitive view, unmask, export and permission change is logged. DPDP consent evidence, retention with secure deletion, and a candidate dispute / correction workflow.', btn('Export audit (read-only)', { ic: 'download', act: 'toastAct', data: 'data-m="Audit export generated · Super Admin alerted"' }))}
  <div class="grid g4 u-mb-gap">${kpi({ l: 'Sensitive views (7d)', v: 286, ic: 'eye', tone: 'pause' })}${kpi({ l: 'Unmask events (7d)', v: 41, ic: 'lock-open', tone: 'warn' })}${kpi({ l: 'Retention due (30d)', v: 112, ic: 'trash-2', tone: 'info', s: 'Secure deletion scheduled' })}${kpi({ l: 'Open disputes', v: 3, ic: 'scale', tone: 'bad' })}</div>
  <div class="card u-overflow-hidden">${tabs([['log', 'Audit log'], ['consent', 'Consent status'], ['retention', 'Retention & deletion'], ['disputes', 'Disputes & corrections', 3], ['security', 'Security events']], t, 'audit', 'pad')}
  ${t === 'log' ? table('auditT', { key: 't', rows: AUDIT, filters: [{ k: 'act', l: 'Event', opts: [...new Set(AUDIT.map(a => a.act))] }, { k: 'sens', l: 'Sensitive', opts: ['true', 'false'], fn: (r, v) => String(r.sens) === v }],
    cols: [{ k: 't', l: 'Time', r: a => `<span class="small nowrap">${a.t}</span>` }, { k: 'user', l: 'User', r: a => person(a.user, a.role) }, { k: 'act', l: 'Event', r: a => `<span class="mono small">${a.act}</span>` }, { k: 'obj', l: 'Object', r: a => `<span class="small">${a.obj}</span>` }, { k: 'reason', l: 'Reason', r: a => `<span class="small faint">${a.reason || '—'}</span>` }, { k: 'ip', l: 'IP', r: a => `<span class="mono small">${a.ip}</span>` }, { k: 'sens', l: '', r: a => a.sens ? tchip('Sensitive', 'pause') : '' }] }).replace('class="card tblcard"', 'class="tblcard"')
      : t === 'consent' ? `<div class="card-b"><div class="grid g4">${[['Signed (current version)', 312, 'ok'], ['Pending', 18, 'warn'], ['Re-consent needed (v2.0 → v2.1)', 7, 'info'], ['Withdrawn', 2, 'bad']].map(([l, n, t]) => `<div class="mini-stat"><b style="color:var(--${t})">${n}</b><span>${l}</span></div>`).join('')}</div><div class="callout u-mt-14px">${ic('shield-check')}<div>Itemised consent is mandatory before any third-party check. Evidence is versioned (privacy notice version, OTP, timestamp, IP, hash).</div></div></div>`
        : t === 'retention' ? `<div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>Client</th><th>Policy</th><th class="num">Cases due</th><th>Next run</th><th>Method</th><th></th></tr></thead><tbody>${CLIENTS.slice(0, 6).map((c, i) => `<tr><td data-l="Client">${c.name}</td><td data-l="Policy">${c.retention} after closure</td><td data-l="Due" class="num">${[24, 8, 31, 12, 3, 34][i]}</td><td data-l="Next run">01 Dec 02:00</td><td data-l="Method">${tchip('Crypto-shred + purge', 'info')}</td><td>${btn('Preview', { c: 'xs' })}</td></tr>`).join('')}</tbody></table></div><div class="card-f"><span class="faint small grow">Deletion certificates are generated per run. Legal-hold cases are skipped.</span></div>`
          : t === 'disputes' ? `<div class="card-b"><div class="kanban" style="grid-template-columns:repeat(4,minmax(220px,1fr))">${[['Received', [['Lavanya Nair', 'Address result disputed']]], ['Under review', [['Vasanth Kumar', 'Claims residence for 3 yrs'], ['Ajith Balaji', 'Name spelling correction']]], ['Corrected / re-issued', [['Gayathri Menon', 'Report v2 issued']]], ['Closed — upheld', [['Uma Rao', 'Original result upheld']]]].map(([h, items]) => `<div class="kcol"><h4>${h}<span class="chip nodot">${items.length}</span></h4>${items.map(i => `<div class="kcard"><b>${i[0]}</b><span class="faint">${i[1]}</span></div>`).join('')}</div>`).join('')}</div></div>`
            : `<div class="tbl-wrap"><table class="t"><thead><tr><th>Time</th><th>Event</th><th>Detail</th><th>Action</th></tr></thead><tbody>${[['24 Nov 13:58', 'Failed login ×3', 'priya.s@voltechhr.in from 103.21.77.9', 'Account locked 15 min'], ['24 Nov 09:12', 'Login outside IP allow-list', 'Client portal · Meridian Bank user', 'MFA challenged ✓'], ['23 Nov 22:40', 'Bulk export', 'Meena R · 412 rows', 'Super Admin alerted'], ['22 Nov 00:00', 'Auto-disable', 'Bharath Kannan — 46 days inactive', 'Account disabled']].map(r => `<tr><td class="small nowrap">${r[0]}</td><td><b class="small">${r[1]}</b></td><td class="small">${r[2]}</td><td>${tchip(r[3], 'warn')}</td></tr>`).join('')}</tbody></table></div>`}</div>`;
};

/* ---------- SETTINGS ---------- */
VIEWS.settings = () => {
  const t = S.tab.set || 'dupes';
  return `${head('Settings & masters', 'Configurable statuses, duplicate rules, integrations, notification templates and security policies.', '')}
  <div class="card u-overflow-hidden">${tabs([['statuses', 'Status Master', smTotal()], ['emailtpl', 'Email Templates', typeof emTpls === 'function' ? emTpls().length : null], ['dupes', 'Duplicate rules'], ['integrations', 'Integrations', INTEGRATIONS.length], ['notify', 'Notifications & templates'], ['security', 'Security'], ['appearance', 'Appearance & navigation']], t, 'set', 'pad')}
  ${t === 'statuses' ? smView() : t === 'emailtpl' ? emMasterView()
      : t === 'dupes' ? `<div class="card-b"><div class="col">${[['R1 Exact identifier', 'Same client + PAN hash, or Aadhaar last-4 + DOB', '100', 'Block, link existing'], ['R2 Contact', 'Same client + mobile or email + name similarity ≥ 0.9', '80', 'Review queue'], ['R3 Demographic', "Same client + similar name + DOB + father's name", '70', 'Review queue'], ['R4 Cross-client', 'Same PAN hash, different client', 'Info', 'Allowed, no data shared'], ['R5 Re-verification', 'Same client, prior case closed > N days (N = 180)', 'Info', 'Flag & reference prior case']].map(r => `<div class="doc-tile" style="align-items:center"><div class="grow"><b>${r[0]}</b><div class="faint small">${r[1]}</div></div><span class="score" style="background:var(--surface-3)">${r[2]}</span>${sel(['Block, link existing', 'Review queue', 'Allowed, no data shared', 'Flag & reference prior case'], { v: r[3], c: 'sm' })}${sw('', true)}</div>`).join('')}</div><div class="callout u-mt-3">${ic('fingerprint')}<div>Identifiers are compared as keyed hashes (HMAC-SHA256); mobiles normalised to E.164; fuzzy + phonetic name comparison.</div></div></div>`
        : t === 'integrations' ? `<div class="card-b"><div class="grid g3">${INTEGRATIONS.map(i => `<div class="check-card"><div class="ct"><span class="li-ic ${i.st === 'Connected' ? 'accent' : 'warn'}">${ic(i.ic)}</span><div class="grow"><b class="small">${i.n}</b><div class="faint tiny">${i.d}</div></div></div><div class="row between">${tchip(i.st, i.st === 'Connected' ? 'ok' : 'warn')}<span class="tiny faint">${i.calls}</span></div><div class="row end">${btn('Configure', { c: 'xs' })}${btn('Test', { c: 'xs', act: 'toastAct', data: `data-m="${i.n}: connection OK (212 ms)"` })}</div></div>`).join('')}</div></div>`
          : t === 'notify' ? `<div class="card-b"><div class="grid g2"><div>${card('Reminder cadence', `<div class="col u-gap-10px">${[['Day 1', 'DE call + AI reminder call'], ['Day 2', 'DE call + WhatsApp reminder'], ['Day 3', 'Final DE call → Insufficient if no response']].map(([d, a]) => `<div class="row"><span class="chip accent nodot">${d}</span><span class="small">${a}</span></div>`).join('')}</div>`)}</div><div>${card('Message templates', `<div class="list u-bleed">${['Upload link (EN/TA/HI)', 'Document reminder', 'Resubmission required', 'Insufficiency — client', 'Report delivery', 'Auto-acknowledgement'].map(x => `<div class="li"><span class="li-ic">${ic('mail', 'sm')}</span><div class="meta"><b>${x}</b><small>Email · WhatsApp (approved BSP template)</small></div>${btn('Edit', { c: 'xs' })}</div>`).join('')}</div>`)}</div></div></div>`
            : t === 'security' ? `<div class="card-b"><div class="form-grid">${field('MFA', sel(['Required for all users', 'Required for internal users']))}${field('Session timeout', sel(['30 minutes idle', '15 minutes idle', '60 minutes idle']))}${field('Inactivity auto-disable', inp({ v: '45 days' }))}${field('Password policy', sel(['12+ chars, rotation 90 days', '14+ chars, no rotation']))}${field('IP allow-list (internal)', inp({ v: '10.12.0.0/16, 49.207.18.0/24' }))}${field('Rate limit', inp({ v: '120 req / min / user' }))}${field('Bulk export', sel(['Manager role + Super Admin alert', 'Disabled']))}${field('Unmask requires reason', sel(['Yes', 'Yes + TL approval']))}</div><div class="row end u-mt-4">${btn('Submit for approval', { c: 'primary', act: 'toastAct', data: 'data-m="Security policy change submitted (maker-checker)"' })}</div></div>`
              : `<div class="card-b">${themeBody()}</div>`}</div>`;
};

/* ---------- STATUS MASTER (Settings & masters → Status Master tab) ----------
   Stages → flat list of independent statuses (no parent / sub-status). Expand/collapse per stage, add, edit,
   move to another stage, drag-and-drop to reorder (menu offers the same moves for keyboard and touch).
   Data model + persistence: STATUS_MASTER / smSave() next to STATUSES. */
Object.assign(ICONS, {
  'indian-rupee': '<path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/>',
  'grip-vertical': '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
  'chevrons-down-up': '<path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/>',
  'corner-down-right': '<polyline points="15 10 20 15 15 20"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  'tag': '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  'circle-stop': '<circle cx="12" cy="12" r="10"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  'indent': '<polyline points="3 8 7 12 3 16"/><line x1="21" x2="11" y1="12" y2="12"/><line x1="21" x2="11" y1="6" y2="6"/><line x1="21" x2="11" y1="18" y2="18"/>',
  'outdent': '<polyline points="7 8 3 12 7 16"/><line x1="21" x2="11" y1="12" y2="12"/><line x1="21" x2="11" y1="6" y2="6"/><line x1="21" x2="11" y1="18" y2="18"/>',
});
S.smSecClosed = new Set(); S.smQ = '';
const smTat = n => { const [l, t] = SM_TAT[n.tat] || SM_TAT.Running; return `<span class="chip ${t}" ${n.note ? `title="${esc(`${l} · ${n.note}`)}"` : ''}>${esc(l)}</span>`; };
const smMatch = (n, q) => !q || `${n.s} ${n.client} ${n.used} ${n.alert.join(' ')}`.toLowerCase().includes(q);

function smRows(arr, sec, q) {
  return arr.filter(n => smMatch(n, q)).map(n => `<div class="sm-row ${n.on ? '' : 'off'} ${q ? 'hit' : ''}" role="listitem" data-smid="${n.id}" data-sec="${sec.id}" draggable="true">
      <div class="sm-c sm-name">
        <span class="sm-grip" title="Drag to reorder" aria-hidden="true">${ic('grip-vertical', 'sm')}</span>
        <span class="chip ${n.tone}" title="${esc(n.s)}">${esc(n.s)}</span>
        ${n.sys ? `<span class="sm-sys" title="System status — used by live cases. The name is fixed; it can be deactivated but not deleted.">${ic('lock', 'sm')}</span>` : ''}
      </div>
      <div class="sm-c sm-used" title="${esc(n.used)}">${esc(n.used || '—')}</div>
      <div class="sm-c sm-tatc">${smTat(n)}</div>
      <div class="sm-c sm-client" title="${esc(n.client || n.s)}">${esc(n.client || n.s)}</div>
      <div class="sm-c sm-alert" title="${esc(n.alert.join(' · '))}">${n.alert.length ? esc(n.alert.join(' · ')) : '<span class="faint">—</span>'}</div>
      <div class="sm-c sm-on"><label class="switch" title="${n.on ? 'Active' : 'Inactive'}"><input type="checkbox" data-change="smActive" data-id="${n.id}" ${n.on ? 'checked' : ''} aria-label="Active — ${esc(n.s)}"><i></i></label></div>
      <div class="sm-c sm-more"><button class="btn xs ghost icon" data-act="smMenu" data-id="${n.id}" aria-label="Actions for ${esc(n.s)}" title="Actions">${ic('ellipsis-vertical', 'sm')}</button></div>
    </div>`).join('');
}
function smSecHtml(sec, q) {
  if (q && !sec.list.some(k => smMatch(k, q))) return '';
  const n = sec.list.length, open = q ? true : !S.smSecClosed.has(sec.id);
  return `<section class="sm-sec ${open ? '' : 'closed'}" data-secid="${sec.id}">
    <div class="sm-sh">
      <button class="sm-stg" data-act="smSec" data-id="${sec.id}" aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(sec.name)}">${ic('chevron-right', 'sm')}</button>
      <span class="sm-sic">${ic(sec.ic || 'circle-dot', 'sm')}</span>
      <h3>${esc(sec.name)}</h3><span class="sm-cnt">${n}</span>
      <div class="grow"></div>
      <button class="btn xs ghost" data-act="smAdd" data-sec="${sec.id}" title="Add a status to ${esc(sec.name)}">${ic('plus', 'sm')}<span class="desk-only">Add status</span></button>
    </div>
    ${open ? `<div class="sm-grid" role="list" aria-label="${esc(sec.name)} statuses">
      <div class="sm-row sm-hd" aria-hidden="true"><div class="sm-c">Status</div><div class="sm-c sm-used">Used in</div><div class="sm-c sm-tatc">TAT</div><div class="sm-c sm-client">Client sees</div><div class="sm-c sm-alert">Alert to</div><div class="sm-c">Active</div><div></div></div>
      ${n ? smRows(sec.list, sec, q) : `<div class="sm-empty" data-sec="${sec.id}">No statuses in this stage yet — add one, or drop a status here.</div>`}
      <div class="sm-tail" data-sec="${sec.id}">${ic('corner-down-right', 'sm')}Drop here to move it to the end of ${esc(sec.name)}</div>
    </div>` : ''}
  </section>`;
}
function smStats() { let sys = 0, off = 0; smWalk(n => { if (n.sys) sys++; if (!n.on) off++; }); return `${smTotal()} statuses · ${sys} system · ${off} inactive`; }
function smTree() {
  const q = S.smQ.trim().toLowerCase(), h = STATUS_MASTER.map(sec => smSecHtml(sec, q)).join('');
  return h || empty('No matching statuses', 'Try another name, client label, module or role.', 'search', btn('Clear search', { c: 'sm', act: 'smClear' }));
}
function smView() {
  return `<div class="card-b sm-wrap">
    <div class="sm-top"><p class="muted small">Every status grouped by stage — Candidate list, Documents, Batches, Data entry, Verification, Client approval, QC and Final report — with the module that uses it, its effect on TAT, the label the client sees and who is alerted. Every status is independent — there are no parent or sub-statuses. Drag <span class="sm-inline">${ic('grip-vertical', 'sm')}</span> to reorder.</p>${btn('Add status', { c: 'primary', ic: 'plus', act: 'smAdd' })}</div>
    <div class="callout warn">${ic('circle-pause')}<div>Insufficiency, Suggestion and Negative Intimation wait for client approval. Raising any of them alerts the Team Lead, CRT, Operations Manager and Super Admin.</div></div>
    <div class="sm-bar">
      <div class="input-ic sm-q">${ic('search', 'sm')}<input class="input" id="smQ" placeholder="Search statuses, client labels, modules…" value="${esc(S.smQ)}" aria-label="Search statuses"></div>
      <span class="small faint" id="smStats">${smStats()}</span>
      <div class="grow"></div>
      <button class="btn sm" data-act="smAll" data-v="1">${ic('chevrons-up-down', 'sm')}<span class="desk-only">Expand all</span></button>
      <button class="btn sm" data-act="smAll" data-v="0">${ic('chevrons-down-up', 'sm')}<span class="desk-only">Collapse all</span></button>
      <button class="btn sm icon" data-act="smTopMenu" title="More" aria-label="More status master actions">${ic('ellipsis', 'sm')}</button>
    </div>
    <div id="smTree" class="sm-tree">${smTree()}</div>
  </div>`;
}
function smRefresh(flashId) {
  const el = $('#smTree'); if (!el) return;
  el.innerHTML = smTree(); if (!SM_DRAG) el.classList.remove('is-dragging');
  const st = $('#smStats'); if (st) st.innerHTML = smStats();
  const c = $('[data-tabs=set] [data-tab=statuses] .cnt'); if (c) c.textContent = smTotal();
  if (flashId) { const r = $(`.sm-row[data-smid="${flashId}"]`); if (r) { r.classList.add('flash'); r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
}
const smName = id => { const f = smFind(id); return f ? f.n.s : ''; };
function smCommit(msg, flashId) { smSave(); smRefresh(flashId); if (msg) toast(msg); }

/* ----- add / edit form ----- */
const smSecUsed = secId => { const s = STATUS_MASTER.find(x => x.id === secId); let u = ''; s && smWalk(n => { if (n.used) { u = n.used; return true; } }, [s]); return u; };
const smChecked = nm => $(`.modal input[name=${nm}]:checked`)?.value ?? '';
function smForm(id, o = {}) {
  const f = id ? smFind(id) : null, n = f ? f.n : null;
  const secId = f ? f.sec.id : o.sec || STATUS_MASTER[0].id;
  const v = n || { s: '', client: '', used: smSecUsed(secId), tat: 'Running', tone: '', alert: [], on: true, sys: false };
  S.smForm = { id: id || null };
  const sect = (icn, t, d, body) => `<section class="smf-sec"><div class="smf-h"><span class="smf-ic">${ic(icn, 'sm')}</span><div><b>${t}</b><small>${d}</small></div></div>${body}</section>`;
  const title = n ? `Edit “${esc(n.s)}”` : 'Add status';
  modal(title, `<div class="smf">
    ${sect('layers', 'Stage', 'The stage this status belongs to.', `
      <div class="smf-stages" role="radiogroup" aria-label="Stage">${STATUS_MASTER.map(s => `<label class="smf-stage"><input type="radio" name="smStage" value="${s.id}" ${s.id === secId ? 'checked' : ''} data-change="smSecChg"><span>${ic(s.ic || 'circle-dot', 'sm')}${esc(s.name)}</span></label>`).join('')}</div>
      <div class="smf-path" id="smPath" aria-live="polite"></div>`)}
    ${sect('tag', 'Details', 'The internal name, and the label your client sees.', `<div class="form-grid">
      ${field('Status name', inp({ id: 'smName', v: v.s, req: true, ro: v.sys, ph: 'e.g. Awaiting HR response' }), { req: true, hint: v.sys ? `${ic('lock', 'sm')} System status — used by live cases, so the name is fixed.` : '' })}
      ${field('Client sees', inp({ id: 'smClient', v: v.client === v.s ? '' : v.client, ph: 'Same as status name' }))}
      ${field('Used in (module)', `<input class="input" id="smUsed" value="${esc(v.used)}" placeholder="e.g. Verification (all four teams)" ${!n ? 'data-auto="1"' : ''}>`, { full: true })}
    </div>`)}
    ${sect('timer', 'Behaviour', 'What the TAT clock does, and how the status chip looks.', `
      <div class="smf-tat" role="radiogroup" aria-label="Effect on TAT">${[['Running', 'circle-play', 'Clock keeps counting', 'ok'], ['Paused', 'circle-pause', 'Waits for client action', 'warn'], ['Stopped', 'circle-stop', 'Case clock ends here', 'stop']].map(([k, i, d, t]) => `<label class="smf-tc ${t}"><input type="radio" name="smTat" value="${k}" ${v.tat === k ? 'checked' : ''}><span class="smf-tci">${ic(i, 'sm')}</span><span class="smf-tct"><b>${k}</b><small>${d}</small></span><span class="smf-tick">${ic('check', 'sm')}</span></label>`).join('')}</div>
      <div class="smf-lbl">Colour</div>
      <div class="smf-sw" role="radiogroup" aria-label="Colour">${SM_TONES.map(([t, l]) => `<label class="smf-swi" title="${esc(l)}"><input type="radio" name="smTone" value="${t}" ${v.tone === t ? 'checked' : ''} data-change="smPrev"><span class="chip ${t}">${esc(l.split(' — ')[0])}</span></label>`).join('')}</div>`)}
    ${sect('bell', 'Notify', 'Who is alerted when a case moves into this status.', `<div class="sm-roles" role="group" aria-label="Alert to">${SM_ROLES.map(r => `<label class="sm-role"><input type="checkbox" value="${esc(r)}" ${v.alert.includes(r) ? 'checked' : ''}><span class="smf-ck">${ic('check', 'sm')}</span>${esc(r)}</label>`).join('')}</div>`)}
  </div>`, { size: 'sm-modal', sub: n ? esc(f.sec.name) : 'Each status stands on its own. Reorder it later by dragging.',
    foot: `<div class="smf-foot"><div class="smf-prev"><span class="smf-pl">Preview</span><span class="chip" id="smPrevChip"></span><span class="smf-cs" id="smPrevClient"></span></div>${sw('Active', v.on, 'smOn')}</div><button class="btn" data-act="closeAll">Cancel</button><button class="btn primary" data-act="smSubmit">${ic('check', 'sm')}${n ? 'Save changes' : 'Add status'}</button>` });
  ACT.smPrev();
  setTimeout(() => { const nm = $('#smName'); if (nm && !nm.readOnly) nm.focus(); }, 80);
}
ACT.smSecChg = () => {
  const sec = smChecked('smStage'), u = $('#smUsed');
  if (u && u.dataset.auto === '1') u.value = smSecUsed(sec);
  ACT.smPrev();
};
ACT.smPrev = () => {
  const c = $('#smPrevChip'); if (!c) return;
  const name = $('#smName').value.trim() || 'New status', client = $('#smClient').value.trim() || name;
  c.className = `chip ${smChecked('smTone')}`; c.textContent = name;
  $('#smPrevClient').innerHTML = client === name ? '' : `Client sees <b>${esc(client)}</b>`;
  const sec = STATUS_MASTER.find(s => s.id === smChecked('smStage'));
  $('#smPath').innerHTML = [sec ? `${ic(sec.ic || 'circle-dot', 'sm')}${esc(sec.name)}` : '', `<b>${esc(name)}</b>`].filter(Boolean).map(x => `<span>${x}</span>`).join(ic('chevron-right', 'sm'));
};
ACT.smSubmit = () => {
  const m = $('.modal'); if (!validate(m)) { toast('Please complete the required fields', 'warn'); return; }
  const id = S.smForm?.id, nameEl = $('#smName'), name = nameEl.value.trim().replace(/\s+/g, ' ');
  const dup = smByName(name);
  if (dup && dup.n.id !== id) {
    const fd = nameEl.closest('.field'); fd.querySelector('.err')?.remove(); nameEl.style.borderColor = 'var(--bad)';
    fd.insertAdjacentHTML('beforeend', `<span class="err">“${esc(dup.n.s)}” already exists in ${esc(dup.sec.name)} — status names must be unique</span>`);
    nameEl.addEventListener('input', () => { nameEl.style.borderColor = ''; fd.querySelector('.err')?.remove(); }, { once: true });
    nameEl.focus(); return;
  }
  const secId = smChecked('smStage');
  const vals = { client: $('#smClient').value.trim() || name, used: $('#smUsed').value.trim(), tat: smChecked('smTat') || 'Running', tone: smChecked('smTone'), on: $('#smOn').checked, alert: $$('.sm-roles input:checked', m).map(i => i.value) };
  let node;
  if (id) {
    const f = smFind(id); node = f.n;
    if (!node.sys) node.s = name;
    Object.assign(node, vals);
    if (f.sec.id !== secId) { f.arr.splice(f.i, 1); smPlace(node, secId); }
  } else { node = { ...smN(name), ...vals, note: '' }; smPlace(node, secId); }
  closeAll();
  smCommit(id ? `“${esc(node.s)}” updated` : `“${esc(node.s)}” added`, node.id);
};
function smPlace(node, secId) {
  const sec = STATUS_MASTER.find(s => s.id === secId) || STATUS_MASTER[0];
  sec.list.push(node);
  S.smSecClosed.delete(sec.id);
}

/* ----- list actions ----- */
ACT.smSec = el => { const id = el.dataset.id; S.smSecClosed.has(id) ? S.smSecClosed.delete(id) : S.smSecClosed.add(id); smRefresh(); $(`[data-act=smSec][data-id="${id}"]`)?.focus(); };
ACT.smAll = el => { S.smSecClosed.clear(); if (el.dataset.v === '0') STATUS_MASTER.forEach(s => S.smSecClosed.add(s.id)); smRefresh(); };
ACT.smClear = () => { S.smQ = ''; const q = $('#smQ'); if (q) { q.value = ''; q.focus(); } smRefresh(); };
ACT.smAdd = el => smForm(null, { sec: el.dataset.sec });
ACT.smEdit = el => smForm(el.dataset.id);
ACT.smActive = el => {
  const f = smFind(el.dataset.id); if (!f) return; f.n.on = el.checked;
  smCommit(`“${esc(f.n.s)}” ${el.checked ? 'activated' : 'deactivated'}${!el.checked && f.n.sys ? ' · hidden from new selections; existing cases keep it' : ''}`);
};
ACT.smMenu = (el, e) => {
  e.stopPropagation(); const f = smFind(el.dataset.id); if (!f) return; const d = `data-id="${f.n.id}"`;
  const items = [{ l: 'Edit', ic: 'pencil', act: 'smEdit', data: d }, '-', { h: 'Move' }];
  if (f.i > 0) items.push({ l: 'Move up', ic: 'arrow-up', act: 'smMv', data: `${d} data-m="up"` });
  if (f.i < f.arr.length - 1) items.push({ l: 'Move down', ic: 'arrow-down', act: 'smMv', data: `${d} data-m="down"` });
  items.push('-');
  items.push(f.n.sys ? { h: `${ic('lock', 'sm')} System status — deactivate instead of deleting` } : { l: 'Delete…', ic: 'trash-2', act: 'smDel', data: d, danger: true });
  menu(el, items);
};
ACT.smMv = el => {
  closeAll(true);
  const f = smFind(el.dataset.id); if (!f) return; const { n, arr, i } = f; let msg = '';
  if (el.dataset.m === 'up' && i > 0) { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; msg = 'moved up'; }
  else if (el.dataset.m === 'down' && i < arr.length - 1) { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; msg = 'moved down'; }
  if (msg) smCommit(`“${esc(n.s)}” ${msg}`, n.id);
};
ACT.smDel = el => {
  closeAll(true);
  const f = smFind(el.dataset.id); if (!f || f.n.sys) return;
  const d = `data-id="${f.n.id}"`;
  modal('Delete status?', `<p class="muted">“<b>${esc(f.n.s)}</b>” will be removed from the ${esc(f.sec.name)} stage. Cases that already carry it keep their history.</p>`, { size: 'sm', foot: `<button class="btn" data-act="closeAll">Cancel</button><button class="btn danger" data-act="smDelDo" ${d}>Delete</button>` });
};
ACT.smDelDo = el => {
  const f = smFind(el.dataset.id); if (!f || f.n.sys) return;
  f.arr.splice(f.i, 1);
  closeAll(); smCommit(`“${esc(f.n.s)}” deleted`);
};
ACT.smTopMenu = (el, e) => { e.stopPropagation(); menu(el, [{ l: 'Export as CSV', ic: 'download', act: 'smExport' }, '-', { l: 'Reset to default statuses…', ic: 'rotate-ccw', act: 'smReset', danger: true }]); };
ACT.smExport = () => {
  closeAll(true);
  const rows = [['Stage', 'Status', 'Used in', 'TAT', 'Client sees', 'Alert to', 'Active', 'System']];
  smWalk((n, arr, i, sec) => { rows.push([sec.name, n.s, n.used, SM_TAT[n.tat]?.[0] || n.tat, n.client, n.alert.join(' · '), n.on ? 'Yes' : 'No', n.sys ? 'Yes' : 'No']); });
  const csv = '﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'status-master.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Exported ${rows.length - 1} statuses`);
};
ACT.smReset = () => modal('Reset Status Master?', '<p class="muted">Restores the default stages, statuses and order. Custom statuses you added are removed. System statuses are never affected on live cases.</p>', { size: 'sm', ok: 'Reset', danger: true, onOk: () => { STATUS_MASTER = smSeed(); S.smSecClosed.clear(); smCommit('Status Master reset to defaults'); } });

/* live search + form preview */
document.addEventListener('input', e => {
  if (e.target.id === 'smQ') { S.smQ = e.target.value; smRefresh(); }
  else if (e.target.id === 'smName' || e.target.id === 'smClient') ACT.smPrev();
  else if (e.target.id === 'smUsed') e.target.dataset.auto = '';
});

/* ----- drag and drop: grip starts a drag; top half of a row = before, bottom half = after (no nesting) ----- */
let SM_DRAG = null, SM_DROP = null, SM_GRIP = false;
const smDropClear = () => { $$('.sm-tree .drop-before,.sm-tree .drop-after,.sm-tree .drop-end').forEach(x => x.classList.remove('drop-before', 'drop-after', 'drop-end')); SM_DROP = null; };
document.addEventListener('pointerdown', e => { SM_GRIP = !!e.target.closest?.('.sm-grip'); });
document.addEventListener('dragstart', e => {
  const row = e.target.closest?.('.sm-row[data-smid]'); if (!row) return;
  if (!SM_GRIP) { e.preventDefault(); return; }                                // rows drag only from the grip
  SM_DRAG = { id: row.dataset.smid }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', smName(SM_DRAG.id));
  requestAnimationFrame(() => { if (!SM_DRAG) return; row.classList.add('dragging'); $('#smTree')?.classList.add('is-dragging'); });
});
document.addEventListener('dragover', e => {
  if (!SM_DRAG) return;
  const t = e.target.closest?.('.sm-row[data-smid], .sm-tail, .sm-empty'); smDropClear(); if (!t) return;
  const tid = t.dataset.smid; let pos = 'end';
  if (tid) {
    if (tid === SM_DRAG.id) return;
    const r = t.getBoundingClientRect();
    pos = (e.clientY - r.top) / r.height < .5 ? 'before' : 'after';
  }
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  t.classList.add(`drop-${pos}`); SM_DROP = { id: tid, pos, sec: t.dataset.sec };
});
document.addEventListener('drop', e => {
  if (!SM_DRAG || !SM_DROP) return; e.preventDefault();
  const drop = SM_DROP, f = smFind(SM_DRAG.id); smDropClear(); if (!f) return;
  const n = f.n; f.arr.splice(f.i, 1); let msg;
  if (drop.pos === 'end') { const sec = STATUS_MASTER.find(s => s.id === drop.sec); sec.list.push(n); msg = `moved to the end of ${esc(sec.name)}`; }
  else { const t = smFind(drop.id); t.arr.splice(drop.pos === 'before' ? t.i : t.i + 1, 0, n); msg = `moved ${drop.pos} “${esc(t.n.s)}”`; }
  SM_DRAG = null; smCommit(`“${esc(n.s)}” ${msg}`, n.id);
});
document.addEventListener('dragend', () => { SM_DRAG = null; smDropClear(); $$('.sm-row.dragging').forEach(r => r.classList.remove('dragging')); SM_GRIP = false; $('#smTree')?.classList.remove('is-dragging'); });

/* ================= VIEWS 5: client portal, candidate link, login ================= */
const ZC = () => CANDS.filter(c => c.client === 'ZTX');
const clientLabel = c => c.group === 'Terminal' ? c.status : c.group === 'Waiting on client' ? 'Action required' : c.group === 'Documents' ? 'Collecting documents' : 'In progress';
const pBanner = () => isClient() ? '' : `<div class="callout u-mb-4">${ic('eye')}<div>Previewing the <b>Zentrix Software</b> client portal as a Client Admin would see it. Data is always filtered by client_id. <a href="#" data-act="setRole" data-v="clientadmin">Switch to Client Admin role →</a></div></div>`;
VIEWS.portal = () => {
  const z = ZC(); const done = z.filter(c => c.group === 'Terminal');
  return `${pBanner()}${head('Welcome back, Rahul', 'Zentrix Software Pvt Ltd · verification overview', `${btn('Add candidates', { c: 'primary', ic: 'user-plus', act: 'go', data: 'data-r="portal-add"' })}`)}
  <div class="grid g4 u-mb-gap">${kpi({ l: 'Candidates in progress', v: z.length - done.length, ic: 'users', go: 'portal-track' })}${kpi({ l: 'Completed this month', v: done.length + 41, ic: 'circle-check', tone: 'ok' })}${kpi({ l: 'On-time rate', v: '93.4%', ic: 'target', tone: 'teal', tr: 1.2 })}${kpi({ l: 'Needs your action', v: z.filter(c => c.group === 'Waiting on client').length || 2, ic: 'circle-pause', tone: 'pause', go: 'portal-insuff' })}</div>
  <div class="grid g-main">${card('Your candidates by stage', `<div class="fig"><canvas id="chPortal"></canvas></div>`, { sub: 'Client-friendly status labels' })}
  ${card('Action needed', `<div class="list u-bleed">${[['Vasanth Nair', 'Relieving letter missing — provide, waive or stop', 'circle-pause', 'pause', 'portal-insuff'], ['Swetha Balaji', 'UG degree certificate missing', 'circle-pause', 'pause', 'portal-insuff'], ['Vasanth Kumar', 'Adverse result — acknowledgement required', 'shield-alert', 'bad', 'portal-reports'], ['Invoice INV/26-27/0412', 'Paid · receipt available', 'receipt-indian-rupee', 'ok', 'portal-invoices']].map(([a, b, i, t, g]) => `<div class="li u-pointer" data-act="go" data-r="${g}"><span class="li-ic ${t}">${ic(i, 'sm')}</span><div class="meta"><b>${a}</b><small class="u-wrap">${b}</small></div>${ic('chevron-right', 'sm')}</div>`).join('')}</div>`)}</div>
  <div class="u-mt-gap">${card('Recent batches', `<div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>Batch</th><th>Created</th><th class="num">Candidates</th><th>Progress</th><th>Expected</th></tr></thead><tbody>${BATCHES.filter(b => b.client === 'ZTX').slice(0, 5).map(b => `<tr><td data-l="Batch" class="mono small"><b>${b.id}</b></td><td data-l="Created" class="small">${fmtD(b.date)}</td><td data-l="Candidates" class="num">${b.n}</td><td data-l="Progress" style="min-width:140px">${bar(b.pct, b.pct > 80 ? 'ok' : '')}<span class="tiny faint">${b.pct}%</span></td><td data-l="Expected" class="small">${fmtDs(b.expected)}</td></tr>`).join('')}</tbody></table></div>`, { raw: true })}</div>`;
};
const _portal = VIEWS.portal; VIEWS.portal = () => { chart('chPortal', () => { const z = ZC(); const lab = ['Collecting documents', 'In progress', 'Action required', 'Verified – Clear', 'Discrepancy / UTV']; const d = [z.filter(c => c.group === 'Documents').length, z.filter(c => c.group === 'Verification' || c.group === 'QC').length, z.filter(c => c.group === 'Waiting on client').length || 2, z.filter(c => c.result === 'G').length + 6, z.filter(c => c.result === 'A' || c.result === 'R').length + 1]; return { type: 'bar', data: { labels: lab, datasets: [{ data: d, backgroundColor: [cssv('--warn'), cssv('--info'), cssv('--pause'), cssv('--ok'), cssv('--bad')], borderRadius: 6, maxBarThickness: 46 }] }, options: { plugins: { legend: { display: false } }, scales: axes() } }; }); return _portal(); };

VIEWS['portal-add'] = () => {
  const m = S.tab['seg-padd'] || 'Single candidate';
  return `${pBanner()}${head('Add candidates', 'Submit one candidate with the form, or many with your Excel template. Missing documents can be uploaded now or collected by our team via a secure link.', seg(['Single candidate', 'Excel upload'], m, 'padd'))}
  <div class="grid g-main">${m === 'Single candidate' ? card('Candidate details', `<div class="form-grid">${field('Full name', inp({ req: true }), { req: true })}${field('Package', sel(['Standard', 'Premium']), { req: true })}${field('Mobile', inp({ ph: '+91', req: true }), { req: true })}${field('Email', inp({ t: 'email', req: true }), { req: true })}${field('Employee / requisition ID', inp())}${field('Batch', sel(['Create new batch', 'BGV-ZTX-20261124-001 (open)']))}</div><h3 style="margin:18px 0 8px">Documents (optional)</h3><div class="grid g2">${['Resume', 'PAN card', 'Relieving letter(s)', 'Degree certificate'].map(d => `<div class="dropzone" style="padding:14px" data-act="fakeUpload">${ic('upload', 'sm')} <b>${d}</b></div>`).join('')}</div>`, { foot: `<button class="btn">Save draft</button><button class="btn primary" data-act="portalSubmit">${ic('send', 'sm')}Submit candidate</button>` })
      : card('Excel upload', `<div class="dropzone" data-act="fakeUpload">${ic('file-spreadsheet', 'lg')}<p class="u-mt-2"><b>Drop your Zentrix template</b> or click to browse</p></div><div class="row u-mt-3">${btn('Download template', { c: 'sm', ic: 'download' })}</div><div class="tbl-wrap card" style="box-shadow:none;margin-top:14px"><table class="t"><thead><tr><th>Row</th><th>Name</th><th>Result</th></tr></thead><tbody><tr><td class="num">2</td><td>Aakash Verma</td><td>${tchip('Ready', 'ok')}</td></tr><tr><td class="num">3</td><td>Bindu Thomas</td><td><span style="color:var(--bad)" class="small">Invalid email format</span></td></tr></tbody></table></div>`, { foot: `<button class="btn">Download error file</button><button class="btn primary" data-act="portalSubmit">Import valid rows</button>` })}
  ${card('Submission status', `<div class="list u-bleed">${ZC().slice(0, 5).map(c => `<div class="li"><div class="meta"><b>${c.name}</b><small>${c.group === 'Documents' ? `${c.docPct}% documents · link sent` : 'Documents complete'}</small></div>${c.group === 'Documents' ? tchip('Missing docs', 'warn') : tchip('Submitted', 'ok')}</div>`).join('')}</div>`, { sub: 'Last 5 submissions' })}</div>`;
};
SEG_HANDLERS.padd = () => rerender();
ACT.portalSubmit = el => { const sc = el.closest('.card'); if (!validate(sc)) { toast('Please complete the required fields', 'warn'); return; } toast('Submitted · acknowledgement emailed · TAT starts when documents are complete'); ntFire('new', { c: { name: $('.form-grid .input', sc)?.value.trim() || 'Excel upload', client: 'ZTX' }, client: 'New verification request submitted in the client portal.' }); };

VIEWS['portal-track'] = () => `${pBanner()}${head('Track candidates', 'Status, checks and expected completion for every Zentrix candidate.', '')}
 ${table('ptrack', { key: 'id', rows: ZC(), open: 'portalCand', filters: [{ k: 'cl', l: 'Status', opts: ['Collecting documents', 'In progress', 'Action required', 'Verified – Clear', 'Verified – Discrepancy', 'Closed'], fn: (r, v) => clientLabel(r) === v }],
  cols: [{ k: 'name', l: 'Candidate', r: c => person(c.name, c.id) }, { k: 'batchId', l: 'Batch', r: c => `<span class="mono small">${c.batchId || '—'}</span>` }, { k: 'pkg', l: 'Package' }, { k: 'st', l: 'Status', r: c => tchip(clientLabel(c), c.group === 'Terminal' ? stBy(c.status).tone : c.group === 'Waiting on client' ? 'pause' : 'info'), sv: c => clientLabel(c) }, { k: 'done', l: 'Checks', r: c => `<div style="min-width:80px">${bar(c.done / c.total * 100, 'ok')}<span class="tiny faint">${c.done}/${c.total}</span></div>`, sv: c => c.done / c.total }, { k: 'due', l: 'Expected', r: c => `<span class="small nowrap">${fmtDs(c.due)}</span>`, sv: c => +c.due }, { k: 'result', l: 'Result', r: c => gar(c.result) }] })}`;
ACT.portalCand = el => { const c = CANDS.find(x => x.id === el.dataset.id); drawer(c.name, `<div class="row tight u-mb-14px">${tchip(clientLabel(c), 'info')}${gar(c.result)}<span class="faint small">Expected ${fmtD(c.due)}</span></div><div class="list card u-no-shadow">${c.checks.map(k => `<div class="li"><div class="meta"><b>${k.label}</b><small>TAT ${k.tat} working days</small></div>${stBy(k.status).g === 'Terminal' ? tchip(k.status, stBy(k.status).tone) : k.status === 'Insufficient' ? tchip('Action required', 'pause') : tchip('In progress', 'info')}</div>`).join('')}</div>`, { sub: `${c.id} · ${c.pkg}`, foot: c.group === 'Terminal' ? `<button class="btn primary" data-act="toastAct" data-m="Report downloaded (password-protected PDF)">${ic('download', 'sm')}Download report</button>` : `<button class="btn" data-act="closeAll">Close</button>` }); };

VIEWS['portal-insuff'] = () => `${pBanner()}${head('Insufficiency — your action', 'We could not obtain these items from the candidate after three days of calls and reminders. The TAT clock is paused until you respond.', '')}
 <div class="grid g2">${ntPortalIns().map(r => `<div class="card" data-id="${r[1]}" data-chk="${r[5]}"><div class="card-b col" style="gap:12px"><div class="row between">${person(r[0], r[1], '')}${tchip(`${r[4]} days`, 'pause')}</div><div class="callout pause">${ic('file-warning')}<div><b>${r[2]}</b><div class="small muted">Calls ${r[3]} recorded · WhatsApp & email reminders sent</div></div></div><div class="dropzone" style="padding:14px" data-act="fakeUpload">${ic('upload', 'sm')} Upload the document</div><div class="row end">${btn('Waive check', { c: 'sm', act: 'insResolve', data: 'data-v="waive"' })}${btn('Stop check', { c: 'sm', act: 'insResolve', data: 'data-v="stop"' })}${btn('Submit document', { c: 'sm primary', act: 'insResolve', data: 'data-v="provided"' })}</div></div></div>`).join('')}</div>`;

VIEWS['portal-reports'] = () => `${pBanner()}${head('Reports', 'Password-protected PDFs. The password follows your organisation’s policy (candidate DOB as DDMMYYYY).', '')}
 <div class="callout bad u-mb-gap">${ic('shield-alert')}<div><b>Vasanth Kumar</b> has an adverse (Discrepancy) result approved by our Manager. Please acknowledge to release the report. <button class="btn xs" style="margin-left:6px" data-act="toastAct" data-m="Acknowledged · report released">Acknowledge</button></div></div>
 ${table('prep', { key: 'id', rows: ZC().filter(c => c.group === 'Terminal'), cols: [{ k: 'r', l: 'Report', r: c => `<b class="mono small">RPT-ZTX-0${c.id.slice(-3)}</b>`, sort: false }, { k: 'name', l: 'Candidate', r: c => person(c.name, c.id) }, { k: 'result', l: 'Result', r: c => gar(c.result) }, { k: 'v', l: 'Version', r: () => 'v1', sort: false }, { k: 'due', l: 'Delivered', r: c => `<span class="small">${fmtDs(dAdd(c.due, -2))}</span>`, sv: c => +c.due }, { k: 'dl', l: '', sort: false, r: () => btn('Download', { c: 'xs', ic: 'download', act: 'toastAct', data: 'data-m="Download logged · password-protected PDF"' }) }] })}`;
VIEWS['portal-invoices'] = () => `${pBanner()}${head('Invoices', 'Your invoices including pass-through costs (university fees, field visits).', '')}${table('pinv', { key: 'no', rows: INVOICES.filter(i => i.client === 'ZTX').concat([{ no: 'INV/26-27/0388', client: 'ZTX', period: 'Sep 2026', cands: 51, checks: 377, base: 221300, pass: 14100, status: 'Paid', due: '15 Oct 2026' }]), search: false, cols: [{ k: 'no', l: 'Invoice', r: i => `<b class="mono small">${i.no}</b>` }, { k: 'period', l: 'Period' }, { k: 'checks', l: 'Checks', cls: 'num' }, { k: 'base', l: 'Charges', r: i => inr(i.base), cls: 'num' }, { k: 'pass', l: 'Pass-through', r: i => inr(i.pass), cls: 'num' }, { k: 'tot', l: 'Total (incl. GST)', r: i => `<b>${inr((i.base + i.pass) * 1.18)}</b>`, cls: 'num' }, { k: 'status', l: 'Status', r: i => tchip(i.status, i.status === 'Paid' ? 'ok' : 'warn') }, { k: 'd', l: '', sort: false, r: () => btn('PDF', { c: 'xs', ic: 'download', act: 'toastAct', data: 'data-m="Invoice PDF downloaded"' }) }] })}`;
VIEWS['portal-users'] = () => `${pBanner()}${head('Users', 'Manage who in Zentrix can submit candidates and download reports. All users sign in with MFA.', btn('Invite user', { c: 'primary', ic: 'user-plus', act: 'inviteUser' }))}<div class="card"><div class="tbl-wrap"><table class="t stack-sm"><thead><tr><th>User</th><th>Role</th><th>Can download reports</th><th>MFA</th><th>Last login</th></tr></thead><tbody>${[['Rahul Menon', 'Client Admin', true], ['Sneha Iyer', 'Client User', false], ['Arjun Das', 'Client User', true]].map(r => `<tr><td data-l="User">${person(r[0], r[0].split(' ')[0].toLowerCase() + '@zentrix.example')}</td><td data-l="Role">${tchip(r[1], 'accent')}</td><td data-l="Reports">${sw('', r[2])}</td><td data-l="MFA">${tchip('On', 'ok')}</td><td data-l="Last" class="small">Today</td></tr>`).join('')}</tbody></table></div></div>`;

/* ---------- CANDIDATE LINK ---------- */
S.cstep = 0; S.clang = 'EN';
const CL_T = { EN: { hi: 'Hi Aravind', otp: 'Enter the 6-digit code sent to +91 •••• 2871', verify: 'Verify', next: 'Continue', back: 'Back', consent: 'I agree' }, TA: { hi: 'வணக்கம் அரவிந்த்', otp: '+91 •••• 2871 க்கு அனுப்பிய 6 இலக்க குறியீட்டை உள்ளிடவும்', verify: 'சரிபார்', next: 'தொடரவும்', back: 'பின்', consent: 'ஒப்புக்கொள்கிறேன்' }, HI: { hi: 'नमस्ते अरविंद', otp: '+91 •••• 2871 पर भेजा गया 6 अंकों का कोड दर्ज करें', verify: 'सत्यापित करें', next: 'आगे बढ़ें', back: 'पीछे', consent: 'मैं सहमत हूँ' } };
VIEWS.candidatelink = () => {
  const L = CL_T[S.clang]; const st = S.cstep; const steps = ['Verify', 'Consent', 'Details', 'History', 'Upload', 'Done'];
  const screens = [
    `<div style="text-align:center;padding-top:30px"><span class="logo" style="margin:0 auto 14px;width:52px;height:52px">${ic('shield-check', 'lg')}</span><h2>${L.hi}</h2><p class="muted small" style="margin:8px 0 18px">Zentrix Software has requested your background verification through Square.</p><p class="small u-mb-10px">${L.otp}</p><div class="otp" style="justify-content:center">${[...Array(6)].map((_, i) => `<input maxlength="1" inputmode="numeric" value="${'482913'[i]}" aria-label="Digit ${i + 1}" style="width:38px;height:46px">`).join('')}</div><p class="tiny faint u-mt-10px">Link valid until 01 Dec 2026 · Resend in 0:42</p></div>`,
    `<h3>Privacy notice & consent</h3><p class="small muted" style="margin:6px 0 10px">Version 2.1 · DPDP Act 2023</p><div class="small" style="background:var(--surface-2);border-radius:8px;padding:10px;max-height:130px;overflow:auto;margin-bottom:10px">We will collect and verify the information below only for your employment screening with Zentrix. Data is retained for 3 years after closure, then securely deleted. You may withdraw consent or request correction at any time.</div>${['Identity (PAN, Aadhaar offline)', 'Past employment & EPFO', 'Education', 'Address (digital)', 'Court records'].map(x => `<label class="check" style="margin:6px 0"><input type="checkbox" checked> ${x}</label>`).join('')}`,
    `<h3>Personal details</h3><div class="col u-mt-10px">${field('Full name (as on ID)', inp({ v: 'Aravind Raman' }))}${field('Date of birth', inp({ t: 'date', v: '1994-06-18' }))}${field("Father's name", inp({ v: 'Raman K' }))}${field('Current address', ta({ v: 'No. 14, 2nd Cross, Anna Nagar West, Chennai 600040' }))}</div>`,
    `<h3>Employment & education</h3><div class="col u-mt-10px">${['Wipro Ltd · Jul 2019 – Feb 2024', 'Freshworks · Jul 2024 – Present', 'B.E. CSE · Anna University · 2016'].map(x => `<div class="doc-tile" style="padding:10px;align-items:center">${ic('briefcase', 'sm')}<span class="small grow">${x}</span>${ic('pencil', 'sm')}</div>`).join('')}<button class="btn sm">${ic('plus', 'sm')}Add employer</button><p class="tiny faint">Dates are picked from a calendar — no free text.</p></div>`,
    `<h3>Upload documents</h3><div style="margin:8px 0 12px">${bar(60, 'ok')}<span class="tiny faint">3 of 5 uploaded</span></div><div class="col">${[['PAN card', true], ['Aadhaar (first 8 digits masked automatically)', true], ['Relieving letter – Wipro', true], ['Payslips (last 3)', false], ['Degree certificate', false]].map(([d, ok]) => `<div class="doc-tile" style="padding:10px;align-items:center"><span class="li-ic ${ok ? 'ok' : ''}">${ic(ok ? 'check' : 'upload', 'sm')}</span><span class="small grow">${d}</span>${ok ? '' : `<button class="btn xs" data-act="fakeUpload">${ic('camera', 'sm')}Add</button>`}</div>`).join('')}</div>`,
    `<div style="text-align:center;padding-top:40px"><span class="li-ic ok" style="width:64px;height:64px;margin:0 auto 14px;border-radius:50%">${ic('circle-check', 'lg')}</span><h2>All set!</h2><p class="muted small u-mt-2">Thank you. Our team will review your documents. You can return to this link to add anything missing.</p></div>`,
  ];
  return `${head('Candidate link', 'Signed single-candidate link (7-day expiry, renewable, OTP). Privacy notice and consent come first, then guided uploads in English, Tamil or Hindi. Completion % is visible to CRT.', `${btn('Resend link', { ic: 'send', act: 'toastAct', data: 'data-m="Link resent via email + WhatsApp"' })}${btn('Renew 7 days', { ic: 'refresh-cw', act: 'toastAct', data: 'data-m="Link renewed until 08 Dec"' })}`)}
  <div class="grid g-side"><div class="col u-gap-gap">${card('Link status', `<dl class="kv"><dt>Candidate</dt><dd>Aravind Raman · CAN-26113</dd><dt>Sent</dt><dd>22 Nov 10:02 · email + WhatsApp</dd><dt>Expires</dt><dd>01 Dec 2026</dd><dt>Opened</dt><dd>3 times · last 23 Nov 18:40</dd><dt>Completion</dt><dd>${Math.round(st / 5 * 100)}%</dd></dl>`)}
   ${card('Steps', `<div class="steps" style="flex-direction:column;align-items:stretch">${steps.map((s, i) => `<span class="${i < st ? 'done' : i === st ? 'on' : ''}" data-act="cstep" data-v="${i}" style="cursor:pointer">${ic(i < st ? 'check' : 'circle', 'sm')}${i + 1}. ${s}</span>`).join('')}</div>`)}</div>
   <div><div class="phone"><div class="notch"></div><div class="scr"><div class="row between u-mb-3"><b class="small" style="font-family:var(--font-display)">Square</b><div class="lang">${['EN', 'TA', 'HI'].map(l => `<button class="btn xs ${S.clang === l ? 'primary' : ''}" data-act="clang" data-v="${l}">${{ EN: 'EN', TA: 'தமிழ்', HI: 'हिं' }[l]}</button>`).join('')}</div></div>
   ${st > 0 && st < 5 ? `<div class="u-mb-3">${bar(st / 5 * 100)}<span class="tiny faint">Step ${st + 1} of 6</span></div>` : ''}${screens[st]}
   <div class="row" style="margin-top:18px">${st > 0 && st < 5 ? `<button class="btn" data-act="cstep" data-v="${st - 1}">${L.back}</button>` : ''}<div class="grow"></div>${st < 5 ? `<button class="btn primary" data-act="cstep" data-v="${st + 1}">${st === 0 ? L.verify : st === 1 ? L.consent : L.next}</button>` : `<button class="btn" data-act="cstep" data-v="0">Restart demo</button>`}</div></div></div></div></div>`;
};
ACT.cstep = el => { S.cstep = +el.dataset.v; rerender(); };
ACT.clang = el => { S.clang = el.dataset.v; rerender(); };

/* ---------- LOGIN ---------- */
S.lstep = 0;
VIEWS.login = () => `<div class="login"><div class="login-art"><div class="row"><span class="sq-logo xl" role="img" aria-label="Square by VHRS"></span></div><div><h1>Every check, every clock, every owner — in <em>one place.</em></h1><p>Intake to report for Voltech HR Services' background verification unit, with DPDP-ready consent, maker-checker reports and live SLA escalation.</p></div><div class="lstats">${[['Checks verified (YTD)', '48,210'], ['On-time rate', '93.4%'], ['Clients', '7']].map(([a, b]) => `<div><b>${b}</b><span>${a}</span></div>`).join('')}</div></div>
 <div class="login-form"><form style="width:min(380px,100%)" data-form="loginSubmit">${S.lstep === 0 ? `<h2 style="font-size:24px">Sign in</h2><p class="muted" style="margin:6px 0 22px">Internal staff and client portal users</p>${seg(['Internal', 'Client portal'], 'Internal', 'ltype')}<div class="col" style="margin-top:18px;gap:14px">${field('Work email', inp({ t: 'email', v: 'arun.p@voltechhr.in' }))}${field('Password', inp({ t: 'password', v: 'demo-password' }))}<div class="row between"><label class="check"><input type="checkbox" checked> Remember this device</label><a href="#" class="small">Forgot password?</a></div><button class="btn primary" style="height:44px">Continue</button></div>` : `<h2 style="font-size:24px">Two-factor check</h2><p class="muted" style="margin:6px 0 22px">Enter the code from your authenticator app</p><div class="otp">${[...Array(6)].map((_, i) => `<input maxlength="1" inputmode="numeric" aria-label="Digit ${i + 1}" value="${'731905'[i]}">`).join('')}</div><button class="btn primary" style="height:44px;width:100%;margin-top:22px">Verify & sign in</button><button type="button" class="btn ghost" style="width:100%;margin-top:8px" data-act="lback">Use a different account</button>`}<p class="tiny faint" style="margin-top:22px;text-align:center">Protected by MFA, IP allow-list and session limits. Accounts disable after 45 days of inactivity.</p></form></div></div>`;
ACT.loginSubmit = () => { if (S.lstep === 0) { S.lstep = 1; render(); } else { S.lstep = 0; $('#root').innerHTML = ''; go(isClient() ? 'portal' : 'dashboard'); toast('Signed in · MFA verified'); } };
ACT.lback = () => { S.lstep = 0; render(); };

/* ---------- CHECK FORMS (BVS data-entry forms from views/applicants) ---------- */
/* Field lists come from the Laravel forms; only those fields are shown. */
const CHECK_FORMS = {"residence": {"view": "applicants/residencecheck", "sections": [{"t": "", "f": [{"l": "Physical Verification", "n": "physical", "ty": "checkbox", "on": 1}, {"l": "Address Line1", "n": "address1", "ty": "text"}, {"l": "Address Line2", "n": "address2", "ty": "text"}, {"l": "Address Line3", "n": "address3", "ty": "text"}, {"l": "Taluk / District", "n": "taluk_district", "ty": "text"}, {"l": "Town / City", "n": "town_city", "ty": "text"}, {"l": "State", "n": "state", "ty": "select", "o": ["Tamil Nadu", "Karnataka", "Kerala", "Andhra Pradesh", "Telangana", "Maharashtra", "Delhi"]}, {"l": "Country", "n": "country", "ty": "select", "o": ["India"]}, {"l": "Pincode", "n": "pincode", "ty": "text"}, {"l": "Address Type", "n": "address_type", "ty": "select", "o": ["Present", "Permanent"]}, {"l": "Residence Type", "n": "residence_type", "ty": "select", "o": ["Owned", "Rented", "Hostel", "Paying Guest"]}]}]}, "office": {"view": "applicants/officecheck", "sections": [{"t": "", "f": [{"l": "Physical Verification", "n": "physical", "ty": "checkbox"}, {"l": "Telephonic Verification", "n": "telephonic", "ty": "checkbox"}, {"l": "Company Name", "n": "company_name", "ty": "text"}, {"l": "Address Line1", "n": "address1", "ty": "text"}, {"l": "Address Line2", "n": "address2", "ty": "text"}, {"l": "Address Line3", "n": "address3", "ty": "text"}, {"l": "Taluk / District", "n": "taluk_district", "ty": "text"}, {"l": "Town / City", "n": "town_city", "ty": "text"}, {"l": "State", "n": "state", "ty": "select", "o": ["Tamil Nadu", "Karnataka", "Kerala", "Andhra Pradesh", "Telangana", "Maharashtra", "Delhi"]}, {"l": "Country", "n": "country", "ty": "select", "o": ["India"]}, {"l": "Pincode", "n": "pincode", "ty": "text"}]}]}, "employment": {"view": "applicants/employment", "sections": [{"t": "", "f": [{"l": "Employee Code", "n": "employee_code", "ty": "text"}, {"l": "Employee Name", "n": "employee_name", "ty": "text"}, {"l": "Employer Name", "n": "employer_name", "ty": "text"}, {"l": "Employment From", "n": "employment_from", "ty": "text"}, {"l": "Employment To", "n": "employment_to", "ty": "text"}, {"l": "Designation (at Leaving)", "n": "designation_leaving", "ty": "text"}, {"l": "Designation for Joining", "n": "designation_joining", "ty": "text"}, {"l": "Employment Type", "n": "employment_type", "ty": "select", "o": ["Permanent", "Contract", "Not Provided", "Not Confirmed"]}, {"l": "Remunerations", "n": "remunerations", "ty": "amount"}, {"l": "Reporting Officer Name", "n": "reporting_officer_name", "ty": "text"}, {"l": "Reporting Officer Designation", "n": "reporting_officer_designation", "ty": "text"}, {"l": "Reason Leaving", "n": "reason_leaving", "ty": "text"}]}]}, "education": {"view": "applicants/education", "sections": [{"t": "", "f": [{"l": "Reg. No", "n": "reg_no", "ty": "text"}, {"l": "Student Name", "n": "student_name", "ty": "text"}, {"l": "University Name", "n": "university_name", "ty": "text"}, {"l": "Institution Name", "n": "institution_name", "ty": "text"}, {"l": "Course", "n": "course", "ty": "text"}, {"l": "Study From", "n": "study_from", "ty": "text"}, {"l": "Study To", "n": "study_to", "ty": "text"}, {"l": "Year of Passing", "n": "yop", "ty": "text"}, {"l": "Education", "n": "check_for", "ty": "select", "o": ["Post Graduation", "Graduation", "Diploma", "HSC", "SSC"]}, {"l": "Education Mode", "n": "education_mode", "ty": "select", "o": ["Distance", "Regular"]}]}]}, "family": {"view": "applicants/familycheck", "sections": [{"t": "", "f": [{"l": "First Name", "n": "first_name", "ty": "text"}, {"l": "Last Name", "n": "last_name", "ty": "text"}, {"l": "Gender", "n": "gender", "ty": "text"}, {"l": "Relationship", "n": "relationship", "ty": "text"}, {"l": "Age", "n": "age", "ty": "text"}, {"l": "Qualification", "n": "qualification", "ty": "text"}, {"l": "Occupation", "n": "occupation", "ty": "text"}]}]}, "criminal": {"view": "applicants/criminalcheck", "sections": [{"t": "", "f": [{"l": "Address1", "n": "address_1", "ty": "text"}, {"l": "Address2", "n": "address_2", "ty": "text"}, {"l": "Address3", "n": "address_3", "ty": "text"}, {"l": "Taluk/District", "n": "taluk_district", "ty": "text"}, {"l": "Town/City", "n": "town_city", "ty": "text"}, {"l": "State", "n": "state", "ty": "select", "o": ["Tamil Nadu", "Karnataka", "Kerala", "Andhra Pradesh", "Telangana", "Maharashtra", "Delhi"]}, {"l": "Country", "n": "country", "ty": "select", "o": ["India"]}, {"l": "Pincode", "n": "pincode", "ty": "text"}]}]}, "reference": {"view": "applicants/reference", "sections": [{"t": "", "f": [{"l": "Reference Name", "n": "reference_name", "ty": "text"}, {"l": "Company Name", "n": "company_name", "ty": "text"}, {"l": "Designation", "n": "designation", "ty": "text"}, {"l": "Contact Number", "n": "contact_number", "ty": "text"}, {"l": "Relationship With Subject", "n": "relationship", "ty": "text"}, {"l": "Employment Dates", "n": "employment_dates", "ty": "text"}]}]}, "identity": {"view": "applicants/identitycheck", "sections": [{"t": "Aadhar Check Details", "f": [{"l": "Name", "n": "name", "ty": "text"}, {"l": "Father Name", "n": "father", "ty": "text"}, {"l": "Aadhar Number", "n": "aadhar_number", "ty": "text"}, {"l": "Address1", "n": "aadhar_address_1", "ty": "text"}, {"l": "Address2", "n": "aadhar_address_2", "ty": "text"}, {"l": "Address3", "n": "aadhar_address_3", "ty": "text"}, {"l": "Taluk/District", "n": "aadhar_taluk_district", "ty": "text"}, {"l": "Town/City", "n": "aadhar_town_city", "ty": "text"}, {"l": "State", "n": "aadhar_state", "ty": "select", "o": ["Tamil Nadu", "Karnataka", "Kerala", "Andhra Pradesh", "Telangana", "Maharashtra", "Delhi"]}, {"l": "Country", "n": "aadhar_country", "ty": "select", "o": ["India"]}, {"l": "Pincode", "n": "aadhar_pincode", "ty": "text"}, {"l": "Date Of Birth", "n": "aadhar_dob", "ty": "text"}]}, {"t": "Pan Check Details", "f": [{"l": "Pan Number", "n": "pan_number", "ty": "text"}, {"l": "First Name", "n": "pan_first_name", "ty": "text"}, {"l": "Last Name", "n": "pan_last_name", "ty": "text"}, {"l": "DOB", "n": "pan_dob", "ty": "text"}, {"l": "Father Name", "n": "pan_father_name", "ty": "text"}]}, {"t": "Driving Check Details", "f": [{"l": "Name", "n": "driv_name", "ty": "text"}, {"l": "Father Name", "n": "driv_father_name", "ty": "text"}, {"l": "License Number", "n": "driv_license", "ty": "text"}, {"l": "Address", "n": "driv_address", "ty": "textarea"}, {"l": "Date Of Birth", "n": "driv_dob", "ty": "text"}, {"l": "Valid Till", "n": "driv_valid_till", "ty": "text"}]}, {"t": "Passport Check Details", "f": [{"l": "Passport Number", "n": "passport_number", "ty": "text"}, {"l": "Sur name", "n": "pass_sur_name", "ty": "text"}, {"l": "Given name", "n": "pass_given_name", "ty": "text"}, {"l": "Place Of Birth", "n": "pass_place_of_birth", "ty": "text"}, {"l": "Date Of Birth", "n": "pass_date_of_birth", "ty": "text"}, {"l": "Place Of Issue", "n": "pass_place_of_issue", "ty": "text"}, {"l": "Date Of Issue", "n": "pass_date_of_issue", "ty": "text"}, {"l": "Date Of Expiry", "n": "pass_date_of_expiry", "ty": "text"}, {"l": "Nationality", "n": "pass_nationality", "ty": "select", "o": ["India"]}, {"l": "Address", "n": "pass_address", "ty": "textarea"}]}, {"t": "Ration Check Details", "f": [{"l": "Card Number", "n": "ration_card_number", "ty": "text"}, {"l": "Ward Number", "n": "ration_ward_number", "ty": "text"}, {"l": "Street Number", "n": "ration_street_number", "ty": "text"}, {"l": "Door Number", "n": "ration_door_number", "ty": "text"}, {"l": "Shop Name", "n": "ration_shop_name", "ty": "text"}, {"l": "Shop Number", "n": "ration_shop_number", "ty": "text"}, {"l": "Address", "n": "ration_address", "ty": "textarea"}]}, {"t": "Voter Check Details", "f": [{"l": "Voters Id Number", "n": "voters_id_number", "ty": "text"}, {"l": "Father Name", "n": "voter_father_name", "ty": "text"}, {"l": "Address", "n": "voter_address", "ty": "textarea"}, {"l": "Date Of Birth", "n": "voter_dob", "ty": "text"}]}]}, "civil": {"view": "applicants/civilcheck", "sections": [{"t": "", "f": [{"l": "Father Name", "n": "father", "ty": "text"}, {"l": "Date Of Birth", "n": "dob", "ty": "text"}, {"l": "Age", "n": "age", "ty": "text"}, {"l": "Present Address", "n": "present_address", "ty": "textarea"}]}]}, "antecedent": {"view": "applicants/antecedent_check", "sections": [{"t": "", "f": [{"l": "Reference Name", "n": "reference_name", "ty": "text"}, {"l": "Company/Institute Name", "n": "company_name", "ty": "text"}, {"l": "Designation", "n": "designation", "ty": "text"}, {"l": "Contact Number", "n": "contact_number", "ty": "text"}]}]}, "global": {"view": "applicants/global_check", "sections": [{"t": "", "f": [{"l": "Father's Name", "n": "father_name", "ty": "text"}, {"l": "DOB", "n": "dob", "ty": "text"}, {"l": "Gender", "n": "gender", "ty": "select", "o": ["Male", "Female", "Other"]}, {"l": "PAN No", "n": "pan_no", "ty": "text"}, {"l": "Aadhar No", "n": "aadhar_no", "ty": "text"}, {"l": "Address", "n": "address", "ty": "textarea"}]}]}, "cibil": {"view": "applicants/cibil_check", "sections": [{"t": "", "f": [{"l": "Father's Name", "n": "father_name", "ty": "text"}, {"l": "DOB", "n": "dob", "ty": "text"}, {"l": "Gender", "n": "gender", "ty": "select", "o": ["Male", "Female", "Other"]}, {"l": "PAN No", "n": "pan_no", "ty": "text"}, {"l": "Aadhar No", "n": "aadhar_no", "ty": "text"}, {"l": "Address", "n": "address", "ty": "textarea"}]}]}, "gst": {"view": "applicants/gst_check", "sections": [{"t": "", "f": [{"l": "Candidate Name", "n": "candidate_name", "ty": "text"}, {"l": "Father Name", "n": "father_name", "ty": "text"}, {"l": "Verified By", "n": "verified_by", "ty": "select", "o": []}, {"l": "GST Status", "n": "gst_status", "ty": "select", "o": []}]}]}, "directorship": {"view": "applicants/directorship_check", "sections": [{"t": "", "f": [{"l": "Candidate Name", "n": "candidate_name", "ty": "text"}, {"l": "Father Name", "n": "father_name", "ty": "text"}, {"l": "DOB", "n": "dob", "ty": "text"}, {"l": "Verified By", "n": "verified_by", "ty": "select", "o": []}, {"l": "DIN Status", "n": "din_status", "ty": "select", "o": []}]}]}, "26as": {"view": "applicants/check26asStatus", "sections": [{"t": "", "f": [{"l": "Candidate Name", "n": "candidate_name", "ty": "text"}, {"l": "Father Name", "n": "father_name", "ty": "text"}, {"l": "DOB", "n": "dob", "ty": "text"}, {"l": "TDS Certificate", "n": "tds_certificate", "ty": "select", "o": ["Yes", "No"]}, {"l": "Salary Check Statement", "n": "salary", "ty": "select", "o": ["Verified", "Not Verified"]}]}]}, "exit_enquiry": {"view": "applicants/exit_enquiry_check", "sections": []}, "uan": {"view": "applicants/uan_check", "sections": [{"t": "", "f": [{"l": "Employer Name", "n": "employer_name", "ty": "text"}, {"l": "Employment Tenure", "n": "employment_tenure", "ty": "text"}, {"l": "UAN Status", "n": "uan_status", "ty": "text"}, {"l": "Remarks", "n": "remarks", "ty": "textarea"}]}]}, "gap": {"view": "applicants/gap_check", "sections": [{"t": "", "f": [{"l": "Employer Name", "n": "employer_name", "ty": "text"}, {"l": "Employment Tenure", "n": "employment_tenure", "ty": "text"}, {"l": "GAP Period", "n": "gap_period", "ty": "text"}, {"l": "Reason", "n": "reason", "ty": "textarea"}]}]}, "medical_license": {"view": "applicants/medical_license_check", "sections": [{"t": "", "f": [{"l": "License Number", "n": "ln", "ty": "text"}, {"l": "First Name", "n": "fn", "ty": "text"}, {"l": "Last Name", "n": "lsn", "ty": "text"}, {"l": "DOB", "n": "dob", "ty": "text"}, {"l": "Father Name", "n": "fan", "ty": "text"}]}]}, "gbs_residence": {"view": "applicants/gbs_residence_check", "sections": [{"t": "GBS Residence Verification", "f": [{"l": "Applicant Name", "n": "applicant_name", "ty": "text"}, {"l": "DOB", "n": "dob", "ty": "text"}, {"l": "Permanent Address", "n": "permanent_address", "ty": "textarea"}]}]}, "gbs_neighbourhood": {"view": "applicants/gbs_neighbourhood_check", "sections": []}, "sbi_employment": {"view": "applicants/sbiemployment", "sections": [{"t": "SBI Employment", "f": [{"l": "Office/Business Address", "n": "off_address", "ty": "textarea"}, {"l": "Address Confirmed", "n": "add_confirm", "ty": "radio", "o": ["Yes", "No"]}, {"l": "Type of Proof", "n": "proof", "ty": "select", "o": ["Visiting Card", "Letter Head", "Old Envelope", "Bill Copy"]}, {"l": "Address Confirmed by", "n": "address_confirmed", "ty": "select", "o": ["Self", "Colleagues", "Receptionist", "Guard"]}, {"l": "Name of Employer/Co", "n": "employer_name", "ty": "text"}, {"l": "Person Met", "n": "person_met", "ty": "text"}, {"l": "Website of Employer/Co (if available)", "n": "website", "ty": "text"}, {"l": "e-mail address of Employer/Co (if available)", "n": "email", "ty": "email"}, {"l": "Mobile No", "n": "mobileno", "ty": "text"}, {"l": "Co. Board Outside Bldg/Office", "n": "bldg_office", "ty": "radio", "o": ["Yes", "No"]}, {"l": "Type of Employer/Co", "n": "employer_type", "ty": "select", "o": ["Pub Ltd", "Pvt Ltd", "Proprietorship", "Partnership", "Others"]}, {"l": "Nature of Business", "n": "business_nature", "ty": "select", "o": ["Manufacturing", "Trading", "Services", "Others"]}, {"l": "Line of Business(for self-employed)", "n": "business_line", "ty": "text"}, {"l": "Year of establishment", "n": "establishment_year", "ty": "text"}, {"l": "Level of Business activity (for self-employed)", "n": "business_level", "ty": "select", "o": ["Normal", "Average", "Low"]}, {"l": "No. of employees", "n": "employees", "ty": "text"}, {"l": "No. of Branches/Offices", "n": "no_branches", "ty": "text"}, {"l": "Office ambience/look", "n": "office_ambience", "ty": "select", "o": ["Excellent", "Good", "Poor"]}, {"l": "Type of Locality", "n": "locality_type", "ty": "select", "o": ["Commercial", "Residential", "Project/Security Area"]}, {"l": "Area", "n": "area", "ty": "text"}, {"l": "Nearest Landmark", "n": "landmark", "ty": "text"}, {"l": "Ease of Locating", "n": "locating", "ty": "select", "o": ["Easy", "Difficult", "Untraceable"]}, {"l": "Terms of employment (for employees)", "n": "employment_terms", "ty": "select", "o": ["Full time", "Part time", "Temporary", "Contract"]}, {"l": "Grade (employees)", "n": "grade", "ty": "select", "o": ["Executive", "Supervisory", "Clerical", "subordinate"]}, {"l": "Years of current employment", "n": "current_year", "ty": "text"}, {"l": "Status", "n": "status", "ty": "select", "o": ["Positive", "Negative", "Amber", "Untraceable", "Mismatch"]}]}]}, "sbi_residence": {"view": "applicants/sbiresidence", "sections": [{"t": "SBI Residence Verification", "f": [{"l": "Address Confirmed", "n": "address_confirmed", "ty": "radio", "o": ["Yes", "No"]}, {"l": "Address Confirmed by", "n": "address_confirmedby", "ty": "select", "o": ["Self", "Family Member", "Guard", "Neighbour"]}, {"l": "Applicant Name", "n": "applicant_name", "ty": "text"}, {"l": "DOB", "n": "dob", "ty": "text"}, {"l": "Person met", "n": "person_met", "ty": "text"}, {"l": "Relationship", "n": "relationship", "ty": "text"}, {"l": "No. of residents in house", "n": "residence_no", "ty": "text"}, {"l": "Years at current Residence", "n": "residence_year", "ty": "year"}, {"l": "No of Earning Family Members", "n": "family_earnings", "ty": "text"}, {"l": "Residence Status", "n": "residence_status", "ty": "select", "o": ["Owned", "Rented", "Coprovided", "PG", "Parents", "Relatives", "BaAc"]}, {"l": "Approx Rent", "n": "approx_rent", "ty": "text"}, {"l": "Approx Value(If Owned)", "n": "approx_value", "ty": "text"}, {"l": "Permanent Address/Phone", "n": "permanent_address", "ty": "textarea"}, {"l": "Bank Name", "n": "bank_name", "ty": "text"}, {"l": "Bank Branch", "n": "bank_branch", "ty": "text"}, {"l": "Vehicles", "n": "vehicles", "ty": "select", "o": ["Four Wheeler", "Two Wheeler", "Others", "Make and Type"]}, {"l": "Location", "n": "location", "ty": "select", "o": ["Easy", "Difficult", "Untraceable"]}, {"l": "Locality", "n": "locality", "ty": "select", "o": ["Posh", "Upper", "Middle", "Lower"]}, {"l": "Accommodation Type", "n": "accom_type", "ty": "select", "o": ["Bungalow", "Flat", "Hutment", "High Income Area", "L Chawl", "U Chawl"]}, {"l": "Interior Conditions", "n": "interior_cndn", "ty": "select", "o": ["Painted", "Furnished", "Carpeted", "Cutains"]}, {"l": "Assets Seen", "n": "assets_seen", "ty": "select", "o": ["Television", "Refrigerator", "Air Conditioner", "Music System"]}, {"l": "Standard of Living", "n": "living_std", "ty": "select", "o": ["Upper", "U Middle", "Middle", "L Middle", "Lower"]}, {"l": "Area", "n": "area", "ty": "text"}, {"l": "Nearest Landmark", "n": "landmark", "ty": "text"}, {"l": "Status", "n": "ver_status", "ty": "select", "o": ["Positive", "Negative", "Amber", "Insufficient"]}]}]}, "sbi_telephonic": {"view": "applicants/sbitelephonic", "sections": [{"t": "SBI Telephonic Client Contact Form", "f": [{"l": "Application/Reference Number", "n": "application_number", "ty": "text"}, {"l": "Name of Applicant", "n": "applicant_name", "ty": "text"}, {"l": "Business Phone", "n": "verification_employment", "ty": "checkbox"}, {"l": "Residence Phone", "n": "verification_residence", "ty": "checkbox"}, {"l": "Address of Applicant", "n": "applicant_address", "ty": "textarea"}, {"l": "Person Spoken to", "n": "person_spoken", "ty": "text"}, {"l": "Relationship with applicant", "n": "applicant_relationship", "ty": "text"}, {"l": "Employer's name and address", "n": "empname_address", "ty": "textarea"}, {"l": "Designation of the Applicant", "n": "designation", "ty": "text"}, {"l": "Nature of Business of Company", "n": "business_nature", "ty": "text"}, {"l": "No. of year at present employment", "n": "employment_year", "ty": "year"}, {"l": "Residence address", "n": "residence_address", "ty": "textarea"}, {"l": "Applicant's Date of Birth/Approx. Age", "n": "applicant_age", "ty": "year"}, {"l": "Contact Telephone No", "n": "telephone_no", "ty": "text"}, {"l": "Special Instructions", "n": "spl_instruction", "ty": "textarea"}, {"l": "Name of applicant confirmed at given", "n": "applicant_confirmed", "ty": "radio", "o": ["yes", "No"]}, {"l": "Mismatch in", "n": "mismatch", "ty": "select", "o": ["Employer Name", "Residence Address", "Office Address"]}, {"l": "Remarks", "n": "remarks", "ty": "textarea"}, {"l": "Proprietor recommendation", "n": "prop_recomm", "ty": "radio", "o": ["Positive", "Negative"]}, {"l": "Verifier Name", "n": "verifier_name", "ty": "text"}, {"l": "Authorised Signatory", "n": "auth_sign", "ty": "year"}, {"l": "Telecalling Log", "n": "date_1", "ty": "text"}, {"l": "Date 2", "n": "date_2", "ty": "text"}, {"l": "Date 3", "n": "date_3", "ty": "text"}, {"l": "Date 4", "n": "date_4", "ty": "text"}, {"l": "Date 5", "n": "date_5", "ty": "text"}, {"l": "Outcome 1", "n": "outcome_1", "ty": "text"}, {"l": "Outcome 2", "n": "outcome_2", "ty": "text"}, {"l": "Outcome 3", "n": "outcome_3", "ty": "text"}, {"l": "Outcome 4", "n": "outcome_4", "ty": "text"}, {"l": "Outcome 5", "n": "outcome_5", "ty": "text"}, {"l": "Person Spoken to", "n": "rperson_spoken", "ty": "text"}, {"l": "Relationship with applicant", "n": "rapplicant_relationship", "ty": "text"}, {"l": "Number of Years Staying", "n": "ryear_stay", "ty": "text"}, {"l": "Ownership of Residence", "n": "rowner", "ty": "text"}, {"l": "Residence address", "n": "rresidence_address", "ty": "textarea"}, {"l": "Contact Telephone No", "n": "rtelephone_no", "ty": "text"}, {"l": "Special Instructions", "n": "rspl_instruction", "ty": "textarea"}, {"l": "Name of applicant confirmed at given", "n": "rapplicant_confirmed", "ty": "radio", "o": ["yes", "No"]}, {"l": "Mismatch in", "n": "rmismatch", "ty": "select", "o": ["Employer Name", "Residence Address", "Office Address"]}, {"l": "Remarks", "n": "rremarks", "ty": "textarea"}, {"l": "Proprietor recommendation", "n": "rprop_recomm", "ty": "radio", "o": ["Positive", "Negative"]}, {"l": "Verifier Name", "n": "rverifier_name", "ty": "text"}, {"l": "Authorised Signatory", "n": "rauth_sign", "ty": "year"}, {"l": "Telecalling Log", "n": "res_date_1", "ty": "text"}, {"l": "Res date 2", "n": "res_date_2", "ty": "text"}, {"l": "Res date 3", "n": "res_date_3", "ty": "text"}, {"l": "Res date 4", "n": "res_date_4", "ty": "text"}, {"l": "Res date 5", "n": "res_date_5", "ty": "text"}, {"l": "Routcome 1", "n": "routcome_1", "ty": "text"}, {"l": "Routcome 2", "n": "routcome_2", "ty": "text"}, {"l": "Routcome 3", "n": "routcome_3", "ty": "text"}, {"l": "Routcome 4", "n": "routcome_4", "ty": "text"}, {"l": "Routcome 5", "n": "routcome_5", "ty": "text"}, {"l": "Status", "n": "ver_status", "ty": "select", "o": ["Positive", "Negative", "Amber", "Insufficient"]}]}]}};
/* several employers: the same form for each, chosen per client in Client Master → Assigned checks */
CHECK_FORMS.employment2 = CHECK_FORMS.employment3 = CHECK_FORMS.employment;
const BVS_CHECKS = [
  ['residence', 'Residence Address Check', 'house'], ['office', 'Office Address Check', 'building'], ['employment', 'Employment 1 Check', 'briefcase'], ['employment2', 'Employment 2 Check', 'briefcase'], ['employment3', 'Employment 3 Check', 'briefcase'],
  ['education', 'Education Check', 'graduation-cap'], ['family', 'Family Check', 'users'], ['criminal', 'Criminal Police Check', 'gavel'],
  ['reference', 'Reference Check', 'phone-call'], ['identity', 'Identity Check', 'id-card'], ['civil', 'Criminal Court Check', 'scale'],
  ['global', 'Global Database Check', 'database'], ['cibil', 'CIBIL Check', 'landmark'], ['uan', 'UAN Check', 'hash'], ['gap', 'GAP Check', 'hourglass'],
  ['medical_license', 'Medical License Check', 'activity'], ['gbs_residence', 'GBS Residence Check', 'house'], ['gbs_neighbourhood', 'GBS Neighbourhood Check', 'map-pin'],
  ['antecedent', 'Antecedent Check', 'history'], ['gst', 'GST Check', 'receipt-indian-rupee'], ['directorship', 'Directorship Check', 'building-2'],
  ['26as', '26AS Check', 'file-spreadsheet'], ['exit_enquiry', 'Exit Enquiry Check', 'log-out'],
  ['sbi_employment', 'SBI Employment Check', 'briefcase'], ['sbi_residence', 'SBI Residence Check', 'house'], ['sbi_telephonic', 'SBI Telephonic Check', 'phone'],
].filter(x => CHECK_FORMS[x[0]]);
/* same order as the catalogue: each form sits with the catalogue check it belongs to */
const BVS_CODE = { residence: 'ADDRP', office: 'ADDRP', gbs_residence: 'ADDRP', sbi_residence: 'ADDRP', gbs_neighbourhood: 'NBR', global: 'DB', cibil: 'CIBIL', family: 'FAM', employment: 'EMP', employment2: 'EMP', employment3: 'EMP', sbi_employment: 'EMP', sbi_telephonic: 'EMP', exit_enquiry: 'EMP', uan: 'UAN', reference: 'REF', gap: 'GAP', education: 'EDU10', antecedent: 'ANT', civil: 'COURT', criminal: 'CRIM', identity: 'PAN', gst: 'GSTD', directorship: 'GSTD', '26as': 'F26AS', medical_license: 'MLC' };
BVS_CHECKS.sort((a, b) => ckRank(BVS_CODE[a[0]]) - ckRank(BVS_CODE[b[0]]));
const bvsCheck = k => BVS_CHECKS.find(x => x[0] === k);
/* checks assigned to each client (client-wise configuration) */
const PKG_BVS = { EMP: 'employment', EDU10: 'education', EDU12: 'education', EDUUG: 'education', EDUPG: 'education', ADDRP: 'residence', ADDRD: 'residence', PAN: 'identity', AAD: 'identity', PASS: 'identity', CRIM: 'criminal', COURT: 'civil', CIBIL: 'cibil', REF: 'reference', GAP: 'gap', DB: 'global' };
const CLIENT_EXTRA = { ZTX: ['uan', 'exit_enquiry'], MRB: ['sbi_employment', 'sbi_residence', 'sbi_telephonic', '26as'], KVL: ['family', 'gbs_residence', 'gbs_neighbourhood'], ORH: ['medical_license'], CFT: ['gst', 'directorship', '26as'], BPB: ['office', 'antecedent'], NGR: ['family'] };
const CLIENT_CHECKS = {};
/* Data Entry shows the checks of the candidate's CLIENT, as set up in User Management → Client Master → Assigned checks */
const cfKeys = c => { if (!c) return []; const all = CLIENT_CHECKS[c.client] || []; return c.deChecks && c.deChecks.length ? [...all.filter(k => c.deChecks.includes(k)), ...(c.addOn || []).filter(k => c.deChecks.includes(k) && !all.includes(k))] : all; };
CLIENTS.forEach(cl => {
  const s = new Set();
  (cl.pkg.length ? cl.pkg : []).forEach(p => (PACKAGES[p] || []).forEach(code => PKG_BVS[code] && s.add(PKG_BVS[code])));
  (CLIENT_EXTRA[cl.code] || []).forEach(k => s.add(k));
  CLIENT_CHECKS[cl.code] = BVS_CHECKS.map(x => x[0]).filter(k => s.has(k));
});
const FORM_DATA = {};

function formPrefill(c, n) {
  if (/^(employee_name|student_name|name|candidate_name|applicant_name)$/.test(n)) return c.name;
  if (n === 'pan_number') return c.pan;
  if (/father/.test(n)) return c.father;
  return '';
}
function formField(c, f, saved) {
  const id = 'ff_' + f.n, v = saved && saved[f.n] != null ? saved[f.n] : formPrefill(c, f.n);
  if (f.ty === 'select') return field(f.l, sel(f.o.map(x => [x, x]), { id, ph: 'Select', v }));
  if (f.ty === 'textarea') return field(f.l, ta({ id, v }), { full: true });
  if (f.ty === 'checkbox') return field('&nbsp;', sw(f.l, saved ? !!saved[f.n] : !!f.on, id));
  if (f.ty === 'radio') return field(f.l, seg(f.o, saved ? saved[f.n] : '', 'ff_' + f.n));
  if (f.ty === 'file') return field(f.l, `<input class="input" id="${id}" type="file">`);
  if (f.ty === 'amount') return field(f.l, amtInp({ id, v, words: true }));
  return field(f.l, inp({ id, v, t: ['email', 'number', 'date'].includes(f.ty) ? f.ty : 'text', ro: f.ro }));
}
/* list of the client's checks + the selected check's form */
function checkFormsPanel(c) {
  const cl = clientBy(c.client), keys = cfKeys(c);
  if (!keys.length) return card('', empty('No checks assigned', `${esc(cl.name)} has no checks assigned yet. Assign them in Check Forms → Checks assigned to client.`, 'list-checks', btn('Assign checks', { c: 'primary', act: 'go', data: 'data-r="checkforms"' })));
  let cur = S.tab.cform && keys.includes(S.tab.cform) ? S.tab.cform : keys[0];
  S.tab.cform = cur;
  const done = k => !!FORM_DATA[c.id + ':' + k];
  const li = k => { const [, l, i] = bvsCheck(k), on = k === cur;
    return `<div class="li" data-act="cformSel" data-k="${k}" style="cursor:pointer;${on ? 'background:var(--accent-soft)' : ''}"><span class="li-ic ${on ? 'accent' : ''}">${ic(i, 'sm')}</span><div class="grow"><b class="small">${esc(l)}</b><div class="faint tiny">${esc(CHECK_FORMS[k].view.replace('applicants/', ''))}.blade.php</div></div>${done(k) ? tchip('Saved', 'ok') : tchip('Pending', 'warn')}</div>`; };
  const left = card(`Checks for ${esc(cl.code)}`, `<div class="list">${keys.map(li).join('')}</div>`, { raw: true, sub: `${esc(cl.name)} · ${keys.filter(done).length} of ${keys.length} forms saved` });
  const F = CHECK_FORMS[cur], saved = FORM_DATA[c.id + ':' + cur], label = bvsCheck(cur)[1];
  const basic = `<div class="fieldset"><legend>Basic information</legend><div class="form-grid c3">${field('Batch', inp({ v: c.batchId || 'Not batched', ro: true }))}${field('Client', inp({ v: cl.name, ro: true }))}${field('Candidate name', inp({ v: c.name, ro: true }))}</div></div>`;
  const secs = F.sections.length ? F.sections.map(s => `<div class="fieldset u-mt-14px"><legend>${esc(s.t || label)}</legend><div class="form-grid">${s.f.map(f => formField(c, f, saved)).join('')}</div></div>`).join('')
    : `<div class="callout u-mt-14px">${ic('info')}<div>This BVS form has only the basic information and a Save button.</div></div>`;
  const right = card(esc(label), `<div id="cformBody">${basic}${secs}</div>`, { sub: 'Data entry form · same fields as the BVS form', act: saved ? tchip('Saved', 'ok') : '', foot: `<div class="row between" style="width:100%"><span class="faint tiny mono">views/${F.view}.blade.php</span><div class="row tight">${btn('Clear', { c: 'ghost', act: 'cformClear' })}${btn('Save & continue', { c: 'primary', ic: 'check', act: 'cformSave' })}</div></div>` });
  return `<div class="grid g-side">${left}<div>${right}</div></div>`;
}
/* case file · Checks tab — one data-entry form per check on the case, built from Form Templates.
   Each check code on the case (c.checks[].code) → its active Form Template (catForms, Verification Catalogue link).
   Fields, types, required flags and repeating blocks all come from the template, so editing a template in
   Form Templates changes what every candidate's Checks tab shows. Saved values: FORM_DATA[caseId:templateId]. */
const CF_STATES = ['Tamil Nadu', 'Karnataka', 'Kerala', 'Andhra Pradesh', 'Telangana', 'Maharashtra', 'Delhi', 'Gujarat', 'West Bengal', 'Uttar Pradesh'];
const CF_COUNTRIES = ['India', 'United Arab Emirates', 'Singapore', 'United States', 'United Kingdom'];
S.cfRep = S.cfRep || {};
/* the case's checks, grouped by the form that captures them (e.g. PAN + Aadhaar → Identity Check) */
function cfTpls(c) {
  const out = [], seen = new Set(), none = [];
  (c.checks || []).forEach(k => { const t = catForms(k.code)[0]; if (!t) { if (!none.includes(k.label)) none.push(k.label); return; } if (seen.has(t.id)) return; seen.add(t.id); out.push(t); });
  return { tpls: out, none };
}
const cfIcon = t => ({ Address: 'house', Employment: 'briefcase', Education: 'graduation-cap', Family: 'users', Criminal: 'gavel', Reference: 'phone-call', Identity: 'id-card', 'Court Records': 'scale', Database: 'database', Financial: 'landmark', Gap: 'hourglass', Professional: 'activity' }[t.vt] || 'file-text');
const cfIsBasic = s => s.fields.length && s.fields.every(f => f.ro || f.beh === 'Auto-fetch');
function cfPrefill(c, f) {
  const cl = clientBy(c.client), k = f.map || '', l = (f.label || '').toLowerCase();
  if (k === 'case.batch') return c.batchId || 'Not batched';
  if (k === 'client.name' || f.type === 'client_name') return cl ? cl.name : c.client;
  if (k === 'cand.name' || f.type === 'cand_name' || /^(employee|student|applicant) name$|^name$/.test(l)) return c.name;
  if (k === 'cand.id' || f.type === 'cand_id') return c.id;
  if (f.type === 'date' && /(^|_)(dob|date_of_birth)$/.test(f.key || '')) return cfIso(c.dob);
  if (/father/.test(l)) return c.father || '';
  if (/^pan (no|number)$/.test(l)) return c.pan || '';
  if (k === 'geo.country' || f.def) return f.def || '';
  return '';
}
const cfOpts = f => f.map === 'geo.state' ? CF_STATES : f.map === 'geo.country' ? CF_COUNTRIES : (f.opts || []);
function cfInput(c, f, id, sv) {
  const v = sv[id] != null ? sv[id] : cfPrefill(c, f), o = { req: f.req, full: f.w === 'full' };
  switch (f.type) {
    case 'textarea': case 'address': case 'vremarks': return field(esc(f.label), ta({ id, v }), o);
    case 'dropdown': case 'vstatus': case 'vtype': case 'disc': case 'vmethod': return field(esc(f.label), sel(cfOpts(f).map(x => [x, x]), { id, ph: 'Select', v }), o);
    case 'radio': case 'yna': return field(esc(f.label), sel((f.opts || []).map(x => [x, x]), { id, ph: 'Select', v }), o);
    case 'checkbox': case 'consent': {
      const opts = f.opts && f.opts.length > 1 ? f.opts : null;
      if (!opts) return field('&nbsp;', sw(esc(f.label), sv[id] != null ? !!sv[id] : true, id));
      return field(esc(f.label), `<div class="row wrap">${opts.map((x, i) => `<label class="check"><input type="checkbox" id="${id}__${i}" ${sv[`${id}__${i}`] ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>`, { ...o, full: true });
    }
    case 'daterange': return field(esc(f.label), `<div class="cf-range"><input class="input" type="date" id="${id}__from" value="${esc(sv[`${id}__from`] || '')}" aria-label="${esc(f.label)} from"><span>to</span><input class="input" type="date" id="${id}__to" value="${esc(sv[`${id}__to`] || '')}" aria-label="${esc(f.label)} to"></div><span class="cf-span" data-dur="${id}">${cfDurText(sv[`${id}__from`], sv[`${id}__to`])}</span>`, o);
    case 'date': case 'vdate': return field(esc(f.label), inp({ id, v, t: 'date' }), o);
    case 'number': return field(esc(f.label), inp({ id, v, t: 'number' }), o);
    case 'email': return field(esc(f.label), inp({ id, v, t: 'email' }), o);
    case 'amount': return field(esc(f.label), amtInp({ id, v, words: true }), o);
    case 'upload': case 'image': case 'attach': case 'evidence': return field(esc(f.label), `<input class="input" id="${id}" type="file">`, o);
    default: return field(esc(f.label), inp({ id, v, ro: f.ro }), o);
  }
}
const cfFid = (s, r, f) => `ff_${s.id}_${r}_${f.key}`;
const cfEntry = f => !FT_LAYOUT.has(f.type) && !['checkbox', 'consent'].includes(f.type);
/* filled / total for progress (repeating blocks count every block that is open) */
function cfFill(c, t) {
  const sv = FORM_DATA[c.id + ':' + t.id] || {}; let a = 0, b = 0;
  t.data.body.sections.forEach(s => { const n = s.repeat ? (S.cfRep[`${c.id}:${s.id}`] || sv[`__rep_${s.id}`] || 1) : 1;
    for (let r = 0; r < n; r++) s.fields.filter(cfEntry).forEach(f => { b++; const id = cfFid(s, r, f); const v = f.type === 'daterange' ? (sv[`${id}__from`] || '') : (sv[id] != null ? sv[id] : cfPrefill(c, f)); if (String(v).trim()) a++; }); });
  return [a, b || 1];
}
function caseForms(c) {
  const cl = clientBy(c.client), { tpls, none } = cfTpls(c);
  if (!tpls.length) return cfSec('', empty('No check forms yet', `None of this case's checks has a data-entry form. Link a form to each check in Verification Catalogue → Data-entry form.`, 'list-checks', btn('Open Verification Catalogue', { c: 'primary', act: 'go', data: 'data-r="catalogue"' })));
  const cur = tpls.some(t => t.id === S.tab.cform) ? S.tab.cform : tpls[0].id; S.tab.cform = cur;
  const done = t => !!(FORM_DATA[c.id + ':' + t.id] || {}).__saved, nDone = tpls.filter(done).length;
  const nav = `<nav class="cf-card cf-fnav" aria-label="Checks">
    <div class="cf-fnav-h"><div><b>Checks for ${esc(c.name.split(' ')[0])}</b><small>${nDone} of ${tpls.length} saved</small></div><div class="cf-meter ${nDone === tpls.length ? 'ok' : ''}"><i style="width:${Math.round(nDone / tpls.length * 100)}%"></i></div></div>
    <ul>${tpls.map(t => { const on = t.id === cur, [a, b] = cfFill(c, t), d = done(t);
      return `<li><button class="${on ? 'on' : ''} ${d ? 'saved' : ''}" data-act="cformSel" data-k="${t.id}" ${on ? 'aria-current="true"' : ''}><span class="cf-fnav-ic">${ic(d ? 'check' : cfIcon(t), 'sm')}</span><span class="cf-fnav-t"><b>${esc(t.name)}</b><small>${d ? 'Saved' : `${a} of ${b} fields`}${(() => { const n = cfDocsFor(c, t).filter(x => x[7] === 'bad' || x[7] === 'warn').length; return n ? ` · <em class="cf-fnav-doc">${ic('paperclip', 'sm')}${n} doc${n > 1 ? 's' : ''} need action</em>` : ''; })()}</small></span></button></li>`; }).join('')}</ul>
    ${(() => { const o = cfDocsOther(c, tpls); return o.length ? `<div class="cf-fnav-other"><b>${ic('paperclip', 'sm')}Other documents</b><ul>${o.map(d => `<li><span>${esc(d[0])}</span>${cfBadge(d[6], d[7])}</li>`).join('')}</ul></div>` : ''; })()}
    ${none.length ? `<p class="cf-fnav-none">${ic('info', 'sm')}No form linked yet: ${none.map(esc).join(', ')}</p>` : ''}
   </nav>`;
  const t = tpls.find(x => x.id === cur), sv = FORM_DATA[c.id + ':' + t.id] || {}, [a, b] = cfFill(c, t), pc = Math.round(a / b * 100), left = b - a;
  const docs = cfDocsFor(c, t), dBad = docs.filter(d => d[7] === 'bad' || d[7] === 'warn').length, dUp = docs.filter(d => d[3]).length;
  const docSec = `<section class="cf-fs cf-fdocs"><header><h4>${ic('paperclip', 'sm')}Documents</h4><span class="${dBad ? 'bad' : docs.length && dUp === docs.length ? 'ok' : ''}">${docs.length ? `${dUp} of ${docs.length} uploaded${dBad ? ` · ${dBad} need${dBad === 1 ? 's' : ''} action` : ''}` : 'None tagged to this check yet'}</span></header>${docs.length ? `<ul class="cf-docs">${docs.map(d => cfDocRow(c, d)).join('')}</ul>` : ''}<button class="cf-drop sm" data-act="fakeUpload">${ic('upload')}<span><b>Upload for ${esc(t.name)}</b><small>PDF, JPG or PNG up to 10 MB · tagged to this check</small></span></button></section>`;
  const secs = t.data.body.sections.map(s => {
    if (cfIsBasic(s)) return `<section class="cf-fs"><header><h4>${esc(s.title)}</h4><span>Pre-filled · read only</span></header><div class="form-grid c3">${s.fields.map(f => field(esc(f.label), inp({ v: cfPrefill(c, f), ro: true }))).join('')}</div></section>${docSec}`;
    const n = s.repeat ? (S.cfRep[`${c.id}:${s.id}`] || sv[`__rep_${s.id}`] || 1) : 1;
    return cfGapPanel(c, t, s) + [...Array(n)].map((_, r) => { const fs = s.fields.filter(cfEntry), got = fs.filter(f => { const id = cfFid(s, r, f); return String(f.type === 'daterange' ? (sv[`${id}__from`] || '') : (sv[id] != null ? sv[id] : cfPrefill(c, f))).trim(); }).length;
      return `<section class="cf-fs" data-sec="${s.id}"><header><h4>${esc(s.title)}${s.repeat ? ` <span class="cf-rep-n">#${r + 1}</span>` : ''}</h4><span class="${got === fs.length ? 'ok' : ''}">${fs.length ? `${got} of ${fs.length} filled` : ''}</span>${cfAddrSec(s) && !t.services.includes('ADDRP') ? `<button class="btn xs ghost" data-act="cfCopyAddr" data-s="${s.id}" data-r="${r}" title="Copy the first address from the Residence Address Check">${ic('copy', 'sm')}Copy from Residence</button>` : ''}${s.repeat && r > 0 && r === n - 1 ? `<button class="btn xs ghost" data-act="cfRepDel" data-s="${s.id}" title="Remove this block">${ic('trash-2', 'sm')}Remove</button>` : ''}</header><div class="form-grid">${s.fields.filter(f => !FT_LAYOUT.has(f.type)).map(f => cfInput(c, f, cfFid(s, r, f), sv)).join('')}</div></section>`; }).join('')
      + (s.fields.some(f => f.key === 'employment_period') ? `<div class="cf-total" data-total="${s.id}">${cfTotalText(s.id)}</div>` : '')
      + (s.repeat && n < (s.maxRep || 5) ? `<div class="cf-rep-add"><button class="btn sm" data-act="cfRepAdd" data-s="${s.id}">${ic('plus', 'sm')}Add ${esc(s.title.replace(/ check$/i, '').replace(/ details$/i, ''))}</button></div>` : '');
  }).join('');
  AFTER.push(cfDecorate);
  return `<div class="cf-forms">${nav}
   <section class="cf-card cf-form">
    <div class="cf-form-h"><span class="cf-fnav-ic lg">${ic(cfIcon(t))}</span><div><h3>${esc(t.name)}</h3><p>Data entry form · from Form Templates (${esc(t.code)} v${esc(t.version)})</p></div>${done(t) ? cfBadge('Saved', 'ok') : cfBadge('Draft', 'warn')}</div>
    <div class="cf-form-p"><div class="cf-meter ${pc === 100 ? 'ok' : ''}"><i style="width:${pc}%"></i></div><span><b>${pc}%</b> complete${left ? ` · ${left} field${left === 1 ? '' : 's'} empty` : ' · all fields filled'}</span>${left ? `<button class="cf-link" data-act="cformMissing">Show empty fields</button>` : ''}</div>
    <div id="cformBody" class="cf-form-b">${secs}</div>
    <div class="cf-form-f"><span class="faint tiny">${ic('list-checks', 'sm')} ${esc(t.services.map(x => catBy(x) ? catBy(x).name : x).join(' · '))}</span><div class="row tight">${btn('Clear', { c: 'ghost', act: 'cformClear' })}${btn('Save & continue', { c: 'primary', ic: 'check', act: 'cformSave' })}</div></div>
   </section>
  </div>`;
}
/* keep what was typed when blocks are added / removed */
function cfCollect() {
  const d = {};
  $$('#cformBody [id^=ff_]').forEach(x => { if (x.readOnly) return; d[x.id] = x.type === 'checkbox' ? x.checked : x.dataset.amt != null ? amtRaw(x.value) : x.value; });
  return d;
}
function cfKeep(c, t) { const k = c.id + ':' + t; FORM_DATA[k] = { ...(FORM_DATA[k] || {}), ...cfCollect() }; }
ACT.cfRepAdd = el => { const c = CANDS.find(x => x.id === S.cand), sid = el.dataset.s, key = `${c.id}:${sid}`, sv = FORM_DATA[c.id + ':' + S.tab.cform] || {};
  cfKeep(c, S.tab.cform); S.cfRep[key] = (S.cfRep[key] || sv[`__rep_${sid}`] || 1) + 1; FORM_DATA[c.id + ':' + S.tab.cform][`__rep_${sid}`] = S.cfRep[key]; rerender(); };
ACT.cfRepDel = el => { const c = CANDS.find(x => x.id === S.cand), sid = el.dataset.s, key = `${c.id}:${sid}`, sv = FORM_DATA[c.id + ':' + S.tab.cform] || {};
  cfKeep(c, S.tab.cform); const n = Math.max(1, (S.cfRep[key] || sv[`__rep_${sid}`] || 1) - 1); S.cfRep[key] = n; FORM_DATA[c.id + ':' + S.tab.cform][`__rep_${sid}`] = n; rerender(); };

/* ---------- Checks tab · error prevention ----------
   1 format rules on ID numbers   2 date logic (ranges, DOB, age, overlaps)   3 type once (prefill + copy address)
   8 save blocked until required fields + documents are complete   9 gaps worked out from the Employment Check */
const CF_RULES = [
  { k: /(^|_)pan(_|$)/, up: true, re: /^[A-Z]{5}[0-9]{4}[A-Z]$/, msg: 'PAN is 5 letters, 4 digits, 1 letter — e.g. ABCDE1234F' },
  { k: /aadhaar|aadhar/, re: /^[2-9][0-9]{3}\s?[0-9]{4}\s?[0-9]{4}$/, msg: 'Aadhaar is 12 digits and does not start with 0 or 1' },
  { k: /pincode/, re: /^[1-9][0-9]{5}$/, msg: 'Pincode is 6 digits and does not start with 0' },
  { k: /passport_number/, up: true, re: /^[A-Z][0-9]{7}$/, msg: 'Passport number is 1 letter and 7 digits — e.g. K1234567' },
  { k: /voter_id/, up: true, re: /^[A-Z]{3}[0-9]{7}$/, msg: 'Voter ID is 3 letters and 7 digits — e.g. ABC1234567' },
  { k: /contact|mobile|phone/, re: /^(\+?91[\s-]?)?[6-9][0-9]{4}\s?[0-9]{5}$/, msg: 'Enter a 10-digit Indian mobile number' },
  { k: /year_of_passing/, test: v => +v >= 1960 && +v <= new Date().getFullYear(), msg: `Year must be between 1960 and ${new Date().getFullYear()}` },
  { k: /(^|_)age$/, test: v => +v >= 14 && +v <= 100, msg: 'Age must be between 14 and 100' },
];
const CF_GAP_DAYS = 30;   // a break longer than this between two employments is a gap
const cfKey = id => (id || '').replace(/^ff_[^_]+_\d+_/, '').replace(/__(from|to|\d+)$/, '');
const cfRule = id => CF_RULES.find(r => r.k.test(cfKey(id)));
const cfIso = s => { const d = s ? new Date(s) : null; return d && !isNaN(d) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''; };
const cfIsDob = id => /(^|_)(dob|date_of_birth)$/.test(cfKey(id));
const cfAgeOf = iso => { const d = new Date(iso), n = new Date(); if (isNaN(d)) return ''; let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
const cfFmt = iso => iso ? fmtD(new Date(iso)) : '—';
function cfMark(el, msg, warn) {
  const f = el.closest('.field'); if (!f) return;
  f.querySelectorAll('.cf-err').forEach(x => x.remove()); f.classList.remove('cf-bad', 'cf-warn');
  if (!msg) return;
  f.classList.add(warn ? 'cf-warn' : 'cf-bad'); f.insertAdjacentHTML('beforeend', `<span class="cf-err">${ic(warn ? 'triangle-alert' : 'circle-x', 'sm')}${msg}</span>`);
}
/* one field: format rule, date rules; returns the error text ('' when fine) */
function cfCheckField(el) {
  if (!el || el.readOnly || !el.id || !el.id.startsWith('ff_')) return '';
  const v = String(el.value || '').trim(); let msg = '';
  const r = cfRule(el.id);
  if (v && r && el.type !== 'date') msg = (r.re ? !r.re.test(v.toUpperCase()) : !r.test(v)) ? r.msg : '';
  if (v && el.type === 'date') {
    const today = cfIso(new Date());
    if (cfIsDob(el.id) || /date_of_issue/.test(cfKey(el.id))) msg = v > today ? 'Date cannot be in the future' : '';
    if (!msg && cfIsDob(el.id) && cfAgeOf(v) < 14) msg = 'Candidate would be under 14 — check the year';
    if (el.id.endsWith('__to')) { const fr = $('#' + CSS.escape(el.id.replace(/__to$/, '__from'))); if (fr && fr.value && v < fr.value) msg = '“To” date is before the “From” date'; }
    if (/date_of_expiry/.test(cfKey(el.id))) { const is = $$('#cformBody input[type=date]').find(x => x.id.replace(/date_of_issue$/, '') === el.id.replace(/date_of_expiry$/, '') && /date_of_issue$/.test(x.id)); if (is && is.value && v <= is.value) msg = 'Expiry must be after the date of issue'; }
  }
  cfMark(el.id.endsWith('__from') ? $('#' + CSS.escape(el.id.replace(/__from$/, '__to'))) || el : el, msg);
  return msg;
}
/* date of birth → age in the same block (age becomes read-only) */
function cfSyncAge(scope) {
  $$('input[type=date]', scope).filter(x => cfIsDob(x.id)).forEach(d => {
    const pre = d.id.slice(0, d.id.length - cfKey(d.id).length), age = $('#' + CSS.escape(pre + 'age'));
    if (!age) return; age.readOnly = true; age.title = 'Calculated from the date of birth'; if (d.value) age.value = cfAgeOf(d.value);
    const f = age.closest('.field'); if (f && !f.querySelector('.hint')) f.insertAdjacentHTML('beforeend', '<span class="hint">Calculated from the date of birth</span>');
  });
}
/* employment blocks that overlap each other (warning, not an error) */
function cfOverlaps() {
  const rows = $$('#cformBody input[id$="employment_period__from"]').map(fr => ({ fr, to: $('#' + CSS.escape(fr.id.replace(/__from$/, '__to'))), n: +(fr.id.match(/^ff_[^_]+_(\d+)_/) || [])[1] + 1 })).filter(x => x.fr.value && x.to && x.to.value);
  rows.forEach(a => { const hit = rows.find(b => b !== a && a.fr.value <= b.to.value && b.fr.value <= a.to.value); if (hit && !a.to.closest('.field').classList.contains('cf-bad')) cfMark(a.to, `Overlaps with employment #${hit.n} (${cfFmt(hit.fr.value)} – ${cfFmt(hit.to.value)}) — confirm dual employment`, true); });
}
function cfDecorate() {
  const body = $('#cformBody'); if (!body) return;
  cfSyncAge(body);
  const today = cfIso(new Date()); $$('input[type=date]', body).forEach(el => { if (cfIsDob(el.id) || /date_of_issue$/.test(el.id)) el.max = today; });   // the date picker greys out future days
  $$('[id^=ff_]', body).forEach(el => { if (el.value && !el.readOnly) cfCheckField(el); });
  cfOverlaps();
  cfDurPaint();
}
document.addEventListener('focusout', e => { const el = e.target; if (el.closest && el.closest('#cformBody') && el.id && el.id.startsWith('ff_')) { cfCheckField(el); if (el.type === 'date') { cfSyncAge($('#cformBody')); cfOverlaps(); } } });
document.addEventListener('input', e => { const el = e.target; if (!el.closest || !el.closest('#cformBody') || !el.id) return; const r = cfRule(el.id); if (r && r.up && el.value !== el.value.toUpperCase()) { const p = el.selectionStart; el.value = el.value.toUpperCase(); el.setSelectionRange(p, p); } if (el.closest('.field.cf-bad')) cfMark(el, ''); });
document.addEventListener('change', e => { const el = e.target; if (el.closest && el.closest('#cformBody') && el.type === 'date') { cfCheckField(el); cfSyncAge($('#cformBody')); cfOverlaps(); } });

/* From–To → 'X years Y months' (both dates count, so 01 Jan – 31 Dec is 1 year) */
function cfDurParts(a, b) {
  const f = a ? new Date(a) : null, t = b ? new Date(b) : null; if (!f || !t || isNaN(f) || isNaN(t) || t < f) return null;
  const e = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1);
  let y = e.getFullYear() - f.getFullYear(), m = e.getMonth() - f.getMonth(), d = e.getDate() - f.getDate();
  if (d < 0) { m--; d += new Date(e.getFullYear(), e.getMonth(), 0).getDate(); } if (m < 0) { y--; m += 12; }
  return { y, m, d, days: Math.round((e - f) / 864e5) };
}
const cfYM = (y, m, d = 0) => (y || m) ? [y ? `${y} year${y > 1 ? 's' : ''}` : '', m ? `${m} month${m > 1 ? 's' : ''}` : ''].filter(Boolean).join(' ') : `${d} day${d === 1 ? '' : 's'}`;
function cfDurText(a, b) { const p = cfDurParts(a, b); return p ? `${cfYM(p.y, p.m, p.d)}` : ''; }
/* total experience across employment blocks (overlapping periods counted once) */
function cfTotalText(sid) {
  const body = document.getElementById('cformBody'), c = CANDS.find(x => x.id === S.cand); if (!c) return '';
  const sv = FORM_DATA[c.id + ':' + S.tab.cform] || {}, get = id => { const x = body && document.getElementById(id); return x ? x.value : sv[id]; };
  const n = S.cfRep[`${c.id}:${sid}`] || sv[`__rep_${sid}`] || 1, spans = [];
  for (let r = 0; r < n; r++) { const a = get(`ff_${sid}_${r}_employment_period__from`), b = get(`ff_${sid}_${r}_employment_period__to`); if (cfDurParts(a, b)) spans.push([a, b]); }
  if (!spans.length) return '';
  spans.sort((x, y) => x[0].localeCompare(y[0])); const merged = [];
  spans.forEach(([a, b]) => { const l = merged[merged.length - 1]; if (l && a <= l[1]) { if (b > l[1]) l[1] = b; } else merged.push([a, b]); });
  let months = 0; merged.forEach(([a, b]) => { const p = cfDurParts(a, b); months += p.y * 12 + p.m; });
  return `<b>Total experience</b> ${cfYM(Math.floor(months / 12), months % 12)}<small> · ${spans.length} employment${spans.length > 1 ? 's' : ''}${merged.length < spans.length ? ', overlaps counted once' : ''}</small>`;
}
function cfDurPaint() {
  const body = document.getElementById('cformBody'); if (!body) return;
  body.querySelectorAll('.cf-span[data-dur]').forEach(x => { const id = x.dataset.dur, a = document.getElementById(id + '__from'), b = document.getElementById(id + '__to'); x.textContent = cfDurText(a && a.value, b && b.value); });
  body.querySelectorAll('.cf-total[data-total]').forEach(x => { x.innerHTML = cfTotalText(x.dataset.total); });
}
document.addEventListener('change', e => { if (e.target.closest && e.target.closest('#cformBody') && e.target.type === 'date') cfDurPaint(); });
/* ---- 3 · type once: copy the address already entered in the Residence Address Check ---- */
const cfBlockVals = (c, t, sec, r) => { const sv = FORM_DATA[c.id + ':' + t.id] || {}, o = {}; sec.fields.forEach(f => { const id = cfFid(sec, r, f); o[f.key] = sv[id] != null ? sv[id] : ''; }); return o; };
const cfAddrSec = s => s.fields.some(f => /^(address_line_1|address_1|present_address|address)$/.test(f.key));
function cfResidenceAddr(c) {
  const t = catForms('ADDRP')[0]; if (!t) return null;
  const sec = t.data.body.sections.find(s => !cfIsBasic(s)); if (!sec) return null;
  const v = cfBlockVals(c, t, sec, 0); return v.address_line_1 ? v : null;
}
ACT.cfCopyAddr = el => {
  const c = CANDS.find(x => x.id === S.cand), a = cfResidenceAddr(c);
  if (!a) { toast('Fill and save the Residence Address Check first — its first address is copied here', 'warn'); return; }
  const pre = `ff_${el.dataset.s}_${el.dataset.r}_`, line = [...new Set([a.address_line_1, a.address_line_2, a.address_line_3, a.town_city, a.taluk_district, a.state, a.pincode].filter(Boolean))].join(', ');
  const map = { address_line_1: a.address_line_1, address_line_2: a.address_line_2, address_line_3: a.address_line_3, address_1: a.address_line_1, address_2: a.address_line_2, address_3: a.address_line_3, taluk_district: a.taluk_district, town_city: a.town_city, state: a.state, country: a.country, pincode: a.pincode, present_address: line, address: line };
  let n = 0; Object.entries(map).forEach(([k, v]) => { const x = $('#' + CSS.escape(pre + k)); if (x && v && !x.readOnly) { x.value = v; n++; cfMark(x, ''); } });
  toast(n ? `Address copied from the Residence Address Check (${n} field${n > 1 ? 's' : ''})` : 'Nothing to copy into this block', n ? 'ok' : 'warn');
};

/* ---- 9 · gaps between employments, worked out from the Employment Check ---- */
function cfGaps(c) {
  const t = catForms('EMP')[0]; if (!t) return null;
  const sec = t.data.body.sections.find(s => s.repeat || !cfIsBasic(s)), sv = FORM_DATA[c.id + ':' + t.id];
  if (!sv || !sec) return null;
  const n = sv[`__rep_${sec.id}`] || 1, jobs = [];
  for (let r = 0; r < n; r++) { const v = cfBlockVals(c, t, sec, r), pre = `ff_${sec.id}_${r}_employment_period`; const fr = sv[pre + '__from'], to = sv[pre + '__to']; if (fr && to) jobs.push({ who: v.employer_name || `Employer ${r + 1}`, fr, to }); }
  jobs.sort((a, b) => a.fr.localeCompare(b.fr));
  const gaps = [];
  for (let i = 1; i < jobs.length; i++) { const end = new Date(jobs[i - 1].to), start = new Date(jobs[i].fr), days = Math.round((start - end) / 864e5) - 1; if (days > CF_GAP_DAYS) { const g0 = new Date(end); g0.setDate(g0.getDate() + 1); const g1 = new Date(start); g1.setDate(g1.getDate() - 1); gaps.push({ prev: jobs[i - 1], next: jobs[i], from: cfIso(g0), to: cfIso(g1), days }); } }
  return { jobs, gaps };
}
const cfDur = d => d >= 60 ? `${Math.round(d / 30.4)} months` : `${d} days`;
function cfGapPanel(c, t, sec) {
  if (!t.services.includes('GAP') || sec.fields.every(f => f.key !== 'gap_period')) return '';
  const g = cfGaps(c);
  if (!g) return `<div class="cf-auto">${ic('info', 'sm')}<div><b>Gaps are worked out from the Employment Check</b><span>Save the Employment Check with each employer's From – To dates, and the gaps longer than ${CF_GAP_DAYS} days appear here.</span></div></div>`;
  if (!g.gaps.length) return `<div class="cf-auto ok">${ic('circle-check', 'sm')}<div><b>No gaps over ${CF_GAP_DAYS} days</b><span>Checked across ${g.jobs.length} employment${g.jobs.length === 1 ? '' : 's'} from the Employment Check.</span></div></div>`;
  return `<div class="cf-auto warn">${ic('hourglass', 'sm')}<div><b>${g.gaps.length} gap${g.gaps.length > 1 ? 's' : ''} found in the Employment Check</b><ul>${g.gaps.map(x => `<li>${cfFmt(x.from)} – ${cfFmt(x.to)} · <b>${cfDur(x.days)}</b> · after ${esc(x.prev.who)}, before ${esc(x.next.who)}</li>`).join('')}</ul></div><button class="btn sm primary" data-act="cfGapFill" data-s="${sec.id}">${ic('sparkles', 'sm')}Fill GAP blocks</button></div>`;
}
ACT.cfGapFill = el => {
  const c = CANDS.find(x => x.id === S.cand), t = tplOf(S.tab.cform), sid = el.dataset.s, g = cfGaps(c); if (!g || !g.gaps.length || !t) return;
  const sec = t.data.body.sections.find(s => s.id === sid), k = c.id + ':' + t.id;
  cfKeep(c, t.id); const d = FORM_DATA[k];
  g.gaps.slice(0, sec.maxRep || 10).forEach((x, r) => { const p = `ff_${sid}_${r}_`; d[p + 'employer_name'] = x.prev.who; d[p + 'employment_tenure__from'] = x.prev.fr; d[p + 'employment_tenure__to'] = x.prev.to; d[p + 'gap_period__from'] = x.from; d[p + 'gap_period__to'] = x.to; });
  d[`__rep_${sid}`] = S.cfRep[`${c.id}:${sid}`] = Math.max(g.gaps.length, 1);
  rerender(); toast(`${g.gaps.length} GAP block${g.gaps.length > 1 ? 's' : ''} filled from the Employment Check — add the reason for each`);
};
const tplOf = id => ftStore().list.find(x => x.id === id);

/* ---- 8 · save only when the form is complete ---- */
function cfProblems(c, t) {
  const body = $('#cformBody'), bad = [];
  $$('[id^=ff_]', body).forEach(el => { if (cfCheckField(el)) bad.push(el); });
  t.data.body.sections.forEach(s => { if (cfIsBasic(s)) return; s.fields.filter(f => f.req && !FT_LAYOUT.has(f.type)).forEach(f => {
    $$(`[id^="ff_${s.id}_"]`, body).filter(x => cfKey(x.id) === f.key && !x.id.endsWith('__to') && !/__\d+$/.test(x.id)).forEach(x => {
      const empty = f.type === 'checkbox' ? false : !String(x.value || '').trim();
      if (empty) { cfMark(f.type === 'daterange' ? $('#' + CSS.escape(x.id.replace(/__from$/, '__to'))) || x : x, f.type === 'daterange' ? 'Enter both dates' : 'Required'); bad.push(x); }
      else if (f.type === 'daterange') { const to = $('#' + CSS.escape(x.id.replace(/__from$/, '__to'))); if (to && !to.value) { cfMark(to, 'Enter both dates'); bad.push(to); } }
    }); }); });
  const docs = cfDocsFor(c, t).filter(d => !d[3] || d[7] === 'bad');
  return { bad: [...new Set(bad)], docs };
}
function cfDoSave(c, t, extra = {}) {
  const tpls = cfTpls(c).tpls, k = t.id;
  FORM_DATA[c.id + ':' + k] = { ...(FORM_DATA[c.id + ':' + k] || {}), ...cfCollect(), ...extra, __saved: true };
  const i = tpls.indexOf(tpls.find(x => x.id === k)), next = tpls.find((x, j) => j > i && !(FORM_DATA[c.id + ':' + x.id] || {}).__saved);
  if (next) S.tab.cform = next.id;
  rerender(); toast(`${esc(t.name)} saved${extra.__waived ? ' · missing documents waived' : ''}${next ? ` · next: ${esc(next.name)}` : ''}`);
}
ACT.cformSave = () => {
  if (S.route === 'checkforms') return cformSaveBvs();   // Check Forms page still uses the BVS field lists
  const c = CANDS.find(x => x.id === S.cand), t = cfTpls(c).tpls.find(x => x.id === S.tab.cform); if (!t) return;
  const { bad, docs } = cfProblems(c, t);
  if (bad.length) { const f = bad[0].closest('.field'); f && f.scrollIntoView({ block: 'center', behavior: 'smooth' }); bad[0].focus({ preventScroll: true }); toast(`${bad.length} field${bad.length > 1 ? 's need' : ' needs'} fixing before ${esc(t.name)} can be saved`, 'warn'); return; }
  if (docs.length) return reasonDlg('Documents missing', `${docs.map(d => `<b>${esc(d[0])}</b> (${esc(d[3] ? d[6] : 'not uploaded')})`).join(', ')} ${docs.length > 1 ? 'are' : 'is'} required for this check. Upload ${docs.length > 1 ? 'them' : 'it'} first, or save with the document${docs.length > 1 ? 's' : ''} waived.`, 'Save with waiver', why => { if (!String(why || '').trim()) { toast('A reason is needed to waive documents', 'warn'); return; } cfDoSave(c, t, { __waived: { reason: why.trim(), docs: docs.map(d => d[0]), by: (ROLES.find(r => r.id === S.role) || ROLES[0]).person, at: new Date().toISOString() } }); }, { label: 'Reason for the waiver', ph: 'e.g. Client approved proceeding without the payslips — recorded in the audit history' });
  cfDoSave(c, t);
};

// highlight empty fields (review aid only — saving works the same as before)
ACT.cformMissing = () => {
  let first = null;
  $$('#cformBody .field').forEach(f => {
    f.classList.remove('cf-miss'); const old = f.querySelector('.cf-miss-t'); old && old.remove();
    const x = f.querySelector('input:not([type=checkbox]):not([readonly]),select,textarea'), w = f.querySelector('[data-seg]');
    const isEmpty = x ? !String(x.value).trim() : w ? !w.querySelector('button.on') : false;
    if (!isEmpty) return;
    f.classList.add('cf-miss'); f.insertAdjacentHTML('beforeend', `<span class="cf-miss-t">${ic('circle-help', 'sm')}Not filled yet</span>`); first = first || f;
    const clear = () => { f.classList.remove('cf-miss'); const t = f.querySelector('.cf-miss-t'); t && t.remove(); };
    (x || w).addEventListener(x ? 'input' : 'click', clear, { once: true });
    if (x && x.tagName === 'SELECT') x.addEventListener('change', clear, { once: true });
  });
  if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); const el = first.querySelector('input,select,textarea,button'); el && el.focus({ preventScroll: true }); }
};


/* ---------- Check Forms page ---------- */
VIEWS.checkforms = () => {
  const code = S.cfClient || 'ZTX', cl = clientBy(code), keys = CLIENT_CHECKS[code] || [];
  const cands = CANDS.filter(c => c.client === code);
  if (!cands.find(c => c.id === S.cand)) { S.cand = cands[0] ? cands[0].id : null; S.tab.cform = null; }
  const c = CANDS.find(x => x.id === S.cand);
  const assign = card(`Checks assigned to ${esc(cl.name)}`, `<div class="grid g4" style="gap:12px">${BVS_CHECKS.map(([k, l]) => `<label class="switch"><input type="checkbox" data-change="cfAssign" data-k="${k}" ${keys.includes(k) ? 'checked' : ''}><i></i><span class="small">${esc(l)}</span></label>`).join('')}</div>`,
    { sub: `${keys.length} of ${BVS_CHECKS.length} checks · each check opens its own data-entry form. Candidates of this client see only these forms.` });
  return `${head('Check forms', 'Client-wise check forms. Pick a client to see the checks assigned to it, then a candidate to fill each check\'s data entry form.', '')}
  <div class="card u-mb-gap"><div class="card-b"><div class="form-grid">${field('Client', sel(CLIENTS.filter(x => x.status !== 'Prospect').map(x => [x.code, `${x.name} (${x.code})`]), { v: code, attr: 'data-change="cfClient"' }))}${field('Candidate', cands.length ? sel(cands.map(x => [x.id, `${x.name} · ${x.id}`]), { v: S.cand, attr: 'data-change="cfCand"' }) : inp({ v: 'No candidates for this client', ro: true }))}</div></div></div>
  <div class="u-mb-gap">${assign}</div>
  ${c ? checkFormsPanel(c) : card('', empty('No candidates', 'This client has no candidates yet.', 'users'))}`;
};
ACT.cfClient = el => { S.cfClient = el.value; S.cand = null; S.tab.cform = null; rerender(); };
ACT.cfCand = el => { S.cand = el.value; S.tab.cform = null; rerender(); };
ACT.cfAssign = el => { const code = S.cfClient || 'ZTX', k = el.dataset.k, s = new Set(CLIENT_CHECKS[code]);
  el.checked ? s.add(k) : s.delete(k); CLIENT_CHECKS[code] = BVS_CHECKS.map(x => x[0]).filter(x => s.has(x));
  rerender(); toast(`${esc(bvsCheck(k)[1])} ${el.checked ? 'assigned to' : 'removed from'} ${code}`); };
ACT.cformSel = el => { S.tab.cform = el.dataset.k; rerender(); };
ACT.cformClear = () => { $$('#cformBody input:not([readonly]), #cformBody select, #cformBody textarea').forEach(x => { if (x.type === 'checkbox') x.checked = false; else x.value = ''; }); $$('#cformBody [data-seg] button').forEach(b => b.classList.remove('on')); };
/* Check Forms page (BVS field lists) */
function cformSaveBvs() {
  const c = CANDS.find(x => x.id === S.cand), keys = cfKeys(c), k = S.tab.cform;
  const d = {};
  $$('#cformBody [id^=ff_]').forEach(x => { d[x.id.slice(3)] = x.type === 'checkbox' ? x.checked : x.dataset.amt != null ? amtRaw(x.value) : x.value; });
  $$('#cformBody [data-seg^=ff_]').forEach(w => { const on = $('button.on', w); d[w.dataset.seg.slice(3)] = on ? on.dataset.v : ''; });
  FORM_DATA[c.id + ':' + k] = d;
  const next = keys.find((x, i) => i > keys.indexOf(k) && !FORM_DATA[c.id + ':' + x]);
  if (next) S.tab.cform = next;
  rerender(); toast(`${esc(bvsCheck(k)[1])} saved${next ? ` · next: ${esc(bvsCheck(next)[1])}` : ''}`);
};

/* ---------- appearance actions ---------- */
ACT.prefColor = el => { if (el.dataset.p) PREF[el.dataset.p] = 'custom'; setPref(el.dataset.k, el.value); };
ACT.prefSel = el => setPref(el.dataset.k, el.value);
ACT.prefPreset = el => { PREF = { ...PREF_DEF, ...THEME_PRESETS[+el.dataset.i][1] }; setPref('mode', PREF.mode); toast(`Theme applied: ${THEME_PRESETS[+el.dataset.i][0]}`); };
ACT.prefExport = () => { const t = JSON.stringify(PREF, null, 2); try { navigator.clipboard.writeText(t); } catch (e) { } modal('Export settings', `<p class="muted small u-mb-10px">Copied to the clipboard. Keep this text to apply the same look in another browser.</p><textarea class="textarea mono" rows="12" readonly>${esc(t)}</textarea>`); };
ACT.prefImport = () => modal('Import settings', `<p class="muted small u-mb-10px">Paste settings exported from this screen.</p><textarea class="textarea mono" id="prefIn" rows="12"></textarea>`, { ok: 'Apply settings', onOk: () => { try { const v = JSON.parse($('#prefIn').value); PREF = { ...PREF_DEF, ...v }; setPref('mode', PREF.mode); toast('Settings imported'); } catch (e) { toast('That text is not valid settings', 'warn'); } } });

