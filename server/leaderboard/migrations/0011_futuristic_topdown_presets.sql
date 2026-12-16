-- Replace the retired four-view sprite identifiers with the current top-down presets.
-- Keep existing player choices visually stable where a close preset exists.
UPDATE profiles
SET futuristic_design = CASE futuristic_design
  WHEN 'white' THEN 'hunter'
  WHEN 'black' THEN 'shadow'
  WHEN 'blue' THEN 'comet'
  WHEN 'cherry' THEN 'striker'
  ELSE futuristic_design
END
WHERE futuristic_design IN ('white', 'black', 'blue', 'cherry');
