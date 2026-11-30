"""Drawings of the pyramid adapter and the energy-storing foot, measured from the models in prosthesis.py."""
from cad.eng_drawing import Sheet, eng_drawing
from prosthesis import (BOLT_D, BOLT_PCD, FLANGE_D, FLANGE_T, FOOT_W, PYRAMID_BASE, PYRAMID_H,
                        PYRAMID_TOP, esr_foot, pyramid_adapter)

NOTES = ["CONCEPT DESIGN FOR A PORTFOLIO. NOT FOR CLINICAL FITTING."]


@eng_drawing(out="drawings/pyramid_adapter.pdf")
def pyramid_adapter_drawing():
    part = pyramid_adapter().shape
    sheet = Sheet("A3", scale=1.5, title="MALE PYRAMID ADAPTER", part_number="HM-PA-01",
                  material="TI-6AL-4V", author="H. MELKONYANTS", notes=NOTES)
    top, front, right, iso = sheet.three_views(part, iso=True)
    top.overall()
    top.hole((BOLT_PCD / 2, 0, FLANGE_T), BOLT_D, thru=True, count=4)
    top.dim((-PYRAMID_TOP / 2, -PYRAMID_TOP / 2, 23), (PYRAMID_TOP / 2, -PYRAMID_TOP / 2, 23))
    front.dim((-FLANGE_D / 2, 0, 0), (-FLANGE_D / 2, 0, FLANGE_T))
    front.dim((PYRAMID_BASE / 2, 0, 11), (PYRAMID_TOP / 2, 0, 11 + PYRAMID_H), orientation="v")
    front.dim((-BOLT_PCD / 2, 0, 0), (BOLT_PCD / 2, 0, 0), text="PCD <>")
    return sheet


@eng_drawing(out="drawings/esr_foot.pdf")
def esr_foot_drawing():
    part = esr_foot().shape
    sheet = Sheet("A3", scale=0.5, title="ENERGY-STORING FOOT KEEL", part_number="HM-FT-01",
                  material="CFRP", author="H. MELKONYANTS", notes=NOTES)
    top, front, right, iso = sheet.three_views(part, iso=True)
    front.overall()
    front.dim((0, 0, 95), (178, 0, 5), orientation="h")
    front.note("C-KEEL", (8, 0, 50), offset=(25, 12))
    front.note("HEEL SPRING", (-40, 0, 8), offset=(-10, -20))
    top.dim((60, -FOOT_W / 2, 13), (60, FOOT_W / 2, 13))
    return sheet


if __name__ == "__main__":
    pyramid_adapter_drawing()
    esr_foot_drawing()
