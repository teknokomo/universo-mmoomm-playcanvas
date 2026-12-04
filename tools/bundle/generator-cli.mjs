#!/usr/bin/env node
import { runNode22Cli } from './node22-runner.mjs'
import { generatorEntryUrl } from './generator-runtime.mjs'

runNode22Cli(generatorEntryUrl)
