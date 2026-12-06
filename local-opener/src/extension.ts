import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { launchApplication, validateApplication } from './launcher';

type FileFamily = 'log' | 'xyz';
type ApplicationPick = vscode.QuickPickItem & { application?: string };

const opening = new Set<string>();

function readUserSetting<T>(key: string, fallback: T): T {
  return vscode.workspace.getConfiguration('gaussianCopilot.external').inspect<T>(key)?.globalValue ?? fallback;
}

function readApplication(family: FileFamily): string {
  const value = readUserSetting(`${family}Application`, '');
  if (typeof value !== 'string') throw new Error('本机程序路径设置必须是字符串。');
  return value;
}

function readArguments(family: FileFamily): string[] {
  const value = readUserSetting<unknown>(`${family}Arguments`, []);
  if (!Array.isArray(value) || value.some((arg) => typeof arg !== 'string')) {
    throw new Error('本机程序附加参数必须是字符串数组，每一项对应一个参数。');
  }
  return value;
}

function commonApplications(family: FileFamily): string[] {
  const homeApplications = path.join(os.homedir(), 'Applications');
  if (process.platform === 'darwin') {
    const names = family === 'log'
      ? ['GaussView.app', 'GaussView 6.app', 'GaussView 6.1.app']
      : ['Avogadro2.app', 'Avogadro.app'];
    return ['/Applications', homeApplications].flatMap((directory) => names.map((name) => path.join(directory, name)));
  }
  const names = family === 'log'
    ? (process.platform === 'win32' ? ['gview.exe'] : ['gview'])
    : (process.platform === 'win32' ? ['avogadro2.exe', 'avogadro.exe'] : ['avogadro2', 'avogadro']);
  const candidates = (process.env.PATH ?? '').split(path.delimiter)
    .filter((directory) => path.isAbsolute(directory))
    .flatMap((directory) => names.map((name) => path.join(directory, name)));
  if (process.platform === 'win32') {
    const folders = family === 'log'
      ? ['GaussView 6', 'GaussView 6.0', 'GaussView 6.1']
      : ['Avogadro2/bin', 'Avogadro/bin'];
    for (const directory of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']]) {
      if (directory) candidates.push(...folders.flatMap((folder) => names.map((name) => path.join(directory, folder, name))));
    }
  } else if (family === 'log') {
    candidates.push('/opt/g16/gv/gview', '/usr/local/gv/gview');
  }
  return candidates;
}

async function selectApplication(family: FileFamily): Promise<string | undefined> {
  const current = readApplication(family);
  const candidates = [...new Set([current, ...commonApplications(family)].filter(Boolean))];
  const existing = await Promise.all(candidates.map(async (application) => {
    try {
      await validateApplication(application);
      return application;
    } catch {
      return undefined;
    }
  }));
  const items: ApplicationPick[] = existing.filter((application): application is string => !!application).map((application) => ({
    label: path.basename(application),
    description: application === current ? '当前选择' : undefined,
    detail: application,
    application,
  }));
  items.push({ label: '选择本机程序…', detail: '选择已安装的可执行文件或 macOS .app' });
  const selected = await vscode.window.showQuickPick(items, {
    title: family === 'log' ? '选择打开 .log/.out 的本机程序' : '选择打开 .xyz 的本机程序',
    placeHolder: family === 'log' ? '例如 GaussView' : '例如 Avogadro 2',
    matchOnDetail: true,
  });
  if (!selected) return undefined;
  let application = selected.application;
  if (!application) {
    const picked = await vscode.window.showOpenDialog({
      title: '选择本机程序',
      openLabel: '使用此程序',
      defaultUri: vscode.Uri.file(process.platform === 'darwin' ? '/Applications' : os.homedir()),
      canSelectFiles: true,
      canSelectFolders: process.platform === 'darwin',
      canSelectMany: false,
      filters: process.platform === 'win32' ? { '可执行程序': ['exe'] } : undefined,
    });
    if (!picked?.length) return undefined;
    if (picked[0].scheme !== 'file') throw new Error('请选择当前电脑上的程序。');
    application = picked[0].fsPath;
  }
  await validateApplication(application);
  await vscode.workspace.getConfiguration('gaussianCopilot.external').update(
    `${family}Application`, application, vscode.ConfigurationTarget.Global,
  );
  return application;
}

function reviveSource(value: unknown): vscode.Uri {
  if (!value || typeof value !== 'object') throw new Error('没有收到要打开的文件。');
  const uri = value as Record<string, unknown>;
  if (typeof uri.scheme !== 'string' || !uri.scheme || typeof uri.path !== 'string') {
    throw new Error('要打开的文件 URI 无效。');
  }
  return vscode.Uri.from({
    scheme: uri.scheme,
    authority: typeof uri.authority === 'string' ? uri.authority : '',
    path: uri.path,
    query: typeof uri.query === 'string' ? uri.query : '',
    fragment: typeof uri.fragment === 'string' ? uri.fragment : '',
  });
}

async function openExternal(source: unknown, chooseApplication = false): Promise<boolean> {
  let key: string | undefined;
  try {
    const uri = reviveSource(source);
    const extension = path.posix.extname(uri.path).toLowerCase();
    if (!['.log', '.out', '.xyz'].includes(extension)) throw new Error('外部打开仅支持 .log、.out 和 .xyz 文件。');
    const openingKey = uri.toString();
    if (opening.has(openingKey)) return false;
    key = openingKey;
    opening.add(key);
    const family: FileFamily = extension === '.xyz' ? 'xyz' : 'log';
    const application = chooseApplication ? await selectApplication(family) : readApplication(family) || await selectApplication(family);
    if (!application) return false;
    await validateApplication(application);
    const args = readArguments(family);
    return await vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification,
      title: 'Gaussian Copilot：用本机程序打开',
    }, async (progress) => {
      const stat = await vscode.workspace.fs.stat(uri);
      if (stat.type & vscode.FileType.Directory) throw new Error('请选择文件。');
      let filePath = uri.fsPath;
      if (uri.scheme !== 'file') {
        progress.report({ message: '正在复制远程文件到本机…' });
        const contents = await vscode.workspace.fs.readFile(uri);
        const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gaussian-copilot-'));
        filePath = path.join(directory, path.posix.basename(uri.path));
        await fs.writeFile(filePath, contents);
      }
      progress.report({ message: `正在启动 ${path.basename(application)}…` });
      await launchApplication(application, filePath, args);
      return true;
    });
  } catch (error) {
    void vscode.window.showErrorMessage(`Gaussian Copilot：外部打开失败：${error instanceof Error ? error.message : String(error)}`);
    return false;
  } finally {
    if (key) opening.delete(key);
  }
}

async function configure(): Promise<boolean> {
  try {
    const selected = await vscode.window.showQuickPick([
      { label: '.log / .out', description: '例如 GaussView', family: 'log' as FileFamily },
      { label: '.xyz', description: '例如 Avogadro 2', family: 'xyz' as FileFamily },
    ], { title: '配置本机外部程序', placeHolder: '选择要配置的文件类型' });
    return selected ? !!(await selectApplication(selected.family)) : false;
  } catch (error) {
    void vscode.window.showErrorMessage(`Gaussian Copilot：配置本机程序失败：${error instanceof Error ? error.message : String(error)}`);
    return false;
  }
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('gaussianCopilot.local.openExternal', openExternal),
    vscode.commands.registerCommand('gaussianCopilot.local.configure', configure),
  );
}
