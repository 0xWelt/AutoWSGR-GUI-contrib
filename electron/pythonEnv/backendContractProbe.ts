import { BACKEND_FLEET_SHIP_TYPE_LABELS } from '../../src/shared/backendFleetShipTypes.generated';

/**
 * 生成 AutoWSGR GUI 运行契约的隔离行为探针。
 *
 * 探针只在短生命周期的 Python 检查进程中替换外部依赖，验证
 * Launcher 公共方法是否真正消费 GUI 环境变量，不修改实际后端进程。
 */
export function buildBackendRuntimeContractProbeLines(
  functionName = '_verify_gui_runtime_contract',
): string[] {
  // 后端的系统自动检测只支持 WSL。离线探针已提供模拟器占位值，无需检测设备环境。
  const probeOs = process.platform === 'linux' ? "os_type='linux', " : '';
  return [
    'class _GuiBackendIncompatible(RuntimeError):',
    '    pass',
    `def ${functionName}(*, load_ocr=False):`,
    '    import os',
    '    from unittest.mock import patch',
    '    from autowsgr.contracts.vessel_types import fleet_vessel_type_contract',
    '    _vessels = fleet_vessel_type_contract()',
    '    _labels = {row["code"]: row["label"] for row in _vessels["ship_types"]}',
    `    if _vessels["schema_version"] != 2 or _labels != ${JSON.stringify(BACKEND_FLEET_SHIP_TYPE_LABELS)}:`,
    "        raise _GuiBackendIncompatible('AutoWSGR 舰种表与 GUI 不一致，请更新后端')",
    '    from autowsgr.infra import resolve_ocr_gpu_enabled',
    '    from autowsgr.infra.config import EmulatorConfig, OCRConfig, UserConfig',
    // 旧版也有 FastOCREngine，但导入 Launcher 已会加载旧依赖。先按公开配置契约拒绝。
    "    if 'enhanced_ship_ocr' in OCRConfig.model_fields:",
    "        raise _GuiBackendIncompatible('请将 AutoWSGR 更新到默认使用内置 FastOCR 的版本')",
    // 外部仓库也必须正确区分白雪换装和俄亥俄。只检查身份解析，不启动识别引擎。
    '    from autowsgr.vision import ship_card_recognizer',
    '    costume_id = getattr(ship_card_recognizer, "wsg_ncc_costume_ship_id", None)',
    '    if not callable(costume_id) or costume_id("1/65_2/XM_NORMAL_65_2.png", {"shipIndex": 652}) != 65:',
    "        raise _GuiBackendIncompatible('WSG-NCC 换装舰卡身份解析不兼容，请更新 AutoWSGR 后端')",
    '    from autowsgr.types import ShipType',
    '    select_identity = getattr(ship_card_recognizer, "select_ship_card_identity", None)',
    '    card = ship_card_recognizer.ShipCardIdentity',
    '    base = card(248, "大淀", ShipType.CL, 0.91, "1/248_2/XM_NORMAL_248_2.png")',
    '    refit = card(1248, "大淀·改", ShipType.CAV, 0.91, "1/1248/XM_NORMAL_1248.png")',
    '    if not callable(select_identity) or select_identity([base]) != base or select_identity([base, refit]) is not None:',
    "        raise _GuiBackendIncompatible('WSG-NCC 舰卡同分处理不兼容，请更新 AutoWSGR 后端')",
    '    from autowsgr.scheduler.launcher import Launcher',
    '    from autowsgr.vision import FastOCREngine',
    // 禁止探针自动搜索模拟器，Linux 和 macOS 也可脱离设备验证。
    `    config = UserConfig(${probeOs}emulator=EmulatorConfig(serial='probe', path='probe'))`,
    '    save_values = []',
    '    def capture_logger(*args, **kwargs):',
    "        save_values.append(kwargs.get('save_images'))",
    '    with patch.dict(os.environ), patch(',
    "        'autowsgr.scheduler.launcher.ConfigManager.load', return_value=config,",
    '    ), patch(',
    "        'autowsgr.scheduler.launcher.setup_logger', side_effect=capture_logger,",
    '    ):',
    "        for flag in ('true', 'false'):",
    "            os.environ['AUTOWSGR_SAVE_IMAGES'] = flag",
    '            Launcher().load_config()',
    '        if save_values != [True, False]:',
    "            raise _GuiBackendIncompatible('AUTOWSGR_SAVE_IMAGES 行为不兼容')",
    "        for mode, expected in [('cuda', True), ('cpu', False)]:",
    "            os.environ['AUTOWSGR_OCR_GPU_MODE'] = mode",
    '            if resolve_ocr_gpu_enabled(not expected) is not expected:',
    "                raise _GuiBackendIncompatible('WSG-NCC 舰卡加速设置不兼容')",
    // 仅在启动前的隔离进程加载模型，依赖扫描和更新检查不重复初始化。
    '    if load_ocr:',
    '        launcher = Launcher()',
    '        launcher.set_config(config)',
    '        if not isinstance(launcher.create_ocr(), FastOCREngine):',
    "            raise _GuiBackendIncompatible('后端未启用 FastOCR')",
  ];
}
