import * as migration_20261107_084816 from './20261107_084816';
import * as migration_20261109_040307_add_habits_and_schedules from './20261109_040307_add_habits_and_schedules';
import * as migration_20261110_115833_add_user_role from './20261110_115833_add_user_role';
import * as migration_20261117_045355_add_project_enhancements from './20261117_045355_add_project_enhancements';
import * as migration_20261117_064010_enhance_missions_system from './20261117_064010_enhance_missions_system';
import * as migration_20261118_155833_add_slug_to_projects_and_missions from './20261118_155833_add_slug_to_projects_and_missions';
import * as migration_20261127_124403_add_google_oauth_user_fields from './20261127_124403_add_google_oauth_user_fields';
import * as migration_20261128_163916_add_exams_and_test_score_fields from './20261128_163916_add_exams_and_test_score_fields';
import * as migration_20261129_064333_add_planners_collection from './20261129_064333_add_planners_collection';
import * as migration_20261130_162000_add_slug_to_flash_cards from './20261130_162000_add_slug_to_flash_cards';
import * as migration_20261130_190000_add_b2_fields_to_media from './20261130_190000_add_b2_fields_to_media';
import * as migration_20261130_200000_add_src_and_provider_to_media from './20261130_200000_add_src_and_provider_to_media';

export const migrations = [
  {
    up: migration_20261107_084816.up,
    down: migration_20261107_084816.down,
    name: '20261107_084816',
  },
  {
    up: migration_20261109_040307_add_habits_and_schedules.up,
    down: migration_20261109_040307_add_habits_and_schedules.down,
    name: '20261109_040307_add_habits_and_schedules',
  },
  {
    up: migration_20261110_115833_add_user_role.up,
    down: migration_20261110_115833_add_user_role.down,
    name: '20261110_115833_add_user_role',
  },
  {
    up: migration_20261117_045355_add_project_enhancements.up,
    down: migration_20261117_045355_add_project_enhancements.down,
    name: '20261117_045355_add_project_enhancements',
  },
  {
    up: migration_20261117_064010_enhance_missions_system.up,
    down: migration_20261117_064010_enhance_missions_system.down,
    name: '20261117_064010_enhance_missions_system',
  },
  {
    up: migration_20261118_155833_add_slug_to_projects_and_missions.up,
    down: migration_20261118_155833_add_slug_to_projects_and_missions.down,
    name: '20261118_155833_add_slug_to_projects_and_missions',
  },
  {
    up: migration_20261127_124403_add_google_oauth_user_fields.up,
    down: migration_20261127_124403_add_google_oauth_user_fields.down,
    name: '20261127_124403_add_google_oauth_user_fields',
  },
  {
    up: migration_20261128_163916_add_exams_and_test_score_fields.up,
    down: migration_20261128_163916_add_exams_and_test_score_fields.down,
    name: '20261128_163916_add_exams_and_test_score_fields',
  },
  {
    up: migration_20261129_064333_add_planners_collection.up,
    down: migration_20261129_064333_add_planners_collection.down,
    name: '20261129_064333_add_planners_collection'
  },
  {
    up: migration_20261130_162000_add_slug_to_flash_cards.up,
    down: migration_20261130_162000_add_slug_to_flash_cards.down,
    name: '20261130_162000_add_slug_to_flash_cards'
  },
  {
    up: migration_20261130_190000_add_b2_fields_to_media.up,
    down: migration_20261130_190000_add_b2_fields_to_media.down,
    name: '20261130_190000_add_b2_fields_to_media'
  },
  {
    up: migration_20261130_200000_add_src_and_provider_to_media.up,
    down: migration_20261130_200000_add_src_and_provider_to_media.down,
    name: '20261130_200000_add_src_and_provider_to_media'
  },
];
