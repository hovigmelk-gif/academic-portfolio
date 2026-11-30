# Keel FEA (cad step solve)

Part: esr_foot_fea in ../fea_models.py, exported to STEP, keel held at the clamp cut (z = 95 mm).
Material: quasi-isotropic CFRP, E 70 GPa, nu 0.1, strength taken as 600 MPa.

| Study | Load | Peak von Mises | Safety factor | Max deflection |
| --- | --- | --- | --- | --- |
| keel_toe.json | 1000 N up under the toe | 265 MPa at the clamp edge (keel body 207-230 MPa) | 2.26 | 13.9 mm |
| keel_heel.json | 1000 N up under the heel | 135 MPa | 4.44 | 2.89 mm |

Linear static, first-pass check only: no fatigue, no laminate layup, no contact. The first design (keel only touching the mount) peaked near 3 GPa, so the keel now runs 13 mm up into the mount.

Re-run: cad model export <esr_foot_fea id> esr_keel.step; cad step solve esr_keel.step --study keel_toe.json --out out --json
