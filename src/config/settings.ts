import * as vscode from 'vscode';
import { BuiltinTemplate, GjfTemplate } from '../templates/types';

export interface GaussianCopilotSettings {
  runCommandTemplate: string;
  preCommands: string[];
  batchDelayMs: number;
  parser: {
    maxFrames: number;
  };
  jobs: {
    autoRefreshSeconds: number;
    username: string;
  };
  viewer: {
    backgroundColor: string;
    style: 'ballStick' | 'stick' | 'sphere' | 'line' | 'cpkBallStick' | 'licorice' | 'spacefill';
    stickRadius: number;
    sphereScale: number;
    vibrationFps: number;
    maxDisplayedFrequencies: number;
    autoZoomOnFrameChange: boolean;
  };
  customTemplates: GjfTemplate[];
}

export function getSettings(): GaussianCopilotSettings {
  const cfg = vscode.workspace.getConfiguration('gaussianCopilot');
  return {
    runCommandTemplate: cfg.get<string>('submit.runCommandTemplate', 'gsub {file}'),
    preCommands: cfg.get<string[]>('submit.preCommands', ['source ~/.bashrc']),
    batchDelayMs: Math.max(0, cfg.get<number>('submit.batchDelayMs', 1500)),
    parser: {
      maxFrames: cfg.get<number>('parser.maxFrames', 500),
    },
    jobs: {
      autoRefreshSeconds: cfg.get<number>('jobs.autoRefreshSeconds', 60),
      username: cfg.get<string>('jobs.username', ''),
    },
    viewer: {
      backgroundColor: cfg.get<string>('viewer.backgroundColor', 'white'),
      style: cfg.get<GaussianCopilotSettings['viewer']['style']>('viewer.style', 'ballStick'),
      stickRadius: cfg.get<number>('viewer.stickRadius', 0.18),
      sphereScale: cfg.get<number>('viewer.sphereScale', 0.25),
      vibrationFps: cfg.get<number>('viewer.vibrationFps', 10),
      maxDisplayedFrequencies: cfg.get<number>('viewer.maxDisplayedFrequencies', 180),
      autoZoomOnFrameChange: cfg.get<boolean>('viewer.autoZoomOnFrameChange', true),
    },
    customTemplates: cfg.get<GjfTemplate[]>('templates.custom', []),
  };
}

export function mergeTemplates(builtin: BuiltinTemplate[], custom: GjfTemplate[]): GjfTemplate[] {
  return [...builtin, ...custom];
}
