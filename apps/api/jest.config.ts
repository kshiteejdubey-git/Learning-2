import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: { allowJs: true } }],
  },
  transformIgnorePatterns: ['node_modules/(?!@nestjs/jwt)'],
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts'],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@lms/types$': '<rootDir>/../../packages/types/src/index.ts',
    '^@lms/config$': '<rootDir>/../../packages/config/src/index.ts',
    '^@lms/shared$': '<rootDir>/../../packages/shared/src/index.ts',
  },
};

export default config;
