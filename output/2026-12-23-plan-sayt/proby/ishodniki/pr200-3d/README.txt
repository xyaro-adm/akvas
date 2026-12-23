Как собрать site/src/assets/3d/pr200.bin заново
1. Распаковать 3d_model_pr200.zip, взять STEP ПР200 (pr200.step).
2. pip install gmsh (проверено на 5.0.0).
3. python3 conv.py pr200.step pr200_excl_light.json <repo>/site/src/assets/3d/pr200.bin 8 5 0.6
   (8 = размер ячейки, 5 = точек на окружность, 0.6 = минимальный размер; plugs.json рядом со скриптом)
pr200_excl_light.json: исключённые поверхности (лишние тела и 127 поверхностей марки ОВЕН/ПР200).
