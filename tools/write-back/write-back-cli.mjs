#!/usr/bin/env node
import { runNode22Cli } from '../bundle/node22-runner.mjs'

runNode22Cli(new URL('./cli.mjs', import.meta.url))
