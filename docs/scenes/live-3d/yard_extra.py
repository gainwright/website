"""Run after mats.py: the site draws its own sky, so the page wants only a small one for reflections, and the clouds. usage: yard_extra.py"""
import json, os
O = os.path.abspath(f"{os.path.dirname(os.path.abspath(__file__))}/../out"); A = os.path.abspath(f"{O}/../art")
json.dump([[f"{O}/sky.png", 1024, 512, 86], [f"{A}/yard_cloud.png", 2048, 1024, 90]], open(f"{O}/yard/extra.json", "w"))
