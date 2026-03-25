-- 1. Check that all required tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN ('farmers', 'farmer_performance_summary', 'deliveries', 'buying_centers');

-- 2. Check that farmer_performance_summary is populated
SELECT COUNT(*) AS total_rows,
       COUNT(DISTINCT farmer_id) AS unique_farmers,
       MIN(year) AS min_year,
       MAX(year) AS max_year,
       MIN(month) AS min_month,
       MAX(month) AS max_month
FROM farmer_performance_summary;

-- 3. Verify farmers have created_at (registration date)
SELECT COUNT(*) AS total_farmers,
       COUNT(created_at) AS with_created_at
FROM farmers;

-- 4. Check a sample farmer's monthly totals and trend (e.g., farmer_id = 1)
SELECT 
  f.farmer_id,
  f.full_name,
  s.year,
  s.month,
  s.total_kg,
  LAG(s.total_kg) OVER (PARTITION BY f.farmer_id ORDER BY s.year, s.month) AS prev_kg,
  CASE
    WHEN s.total_kg > 0 
         AND s.year = EXTRACT(YEAR FROM f.created_at) 
         AND s.month = EXTRACT(MONTH FROM f.created_at) THEN 'New_Farmer'
    WHEN s.total_kg > 0 AND (LAG(s.total_kg) OVER (PARTITION BY f.farmer_id ORDER BY s.year, s.month) IS NULL OR LAG(s.total_kg) OVER (PARTITION BY f.farmer_id ORDER BY s.year, s.month) = 0) THEN 'Activated'
    WHEN s.total_kg = 0 AND LAG(s.total_kg) OVER (PARTITION BY f.farmer_id ORDER BY s.year, s.month) > 0 THEN 'Stopped'
    WHEN s.total_kg > LAG(s.total_kg) OVER (PARTITION BY f.farmer_id ORDER BY s.year, s.month) THEN 'Improved'
    WHEN s.total_kg < LAG(s.total_kg) OVER (PARTITION BY f.farmer_id ORDER BY s.year, s.month) THEN 'Declined'
    ELSE 'Consistent'
  END AS trend
FROM farmers f
LEFT JOIN farmer_performance_summary s ON f.farmer_id = s.farmer_id
WHERE f.farmer_id = 1
ORDER BY s.year, s.month;

-- 5. Test the Route Analysis query for a sample month (e.g., February 2026)
WITH current_month AS (
  SELECT f.route, f.farmer_id, s.total_kg AS current_kg
  FROM farmers f
  JOIN farmer_performance_summary s ON f.farmer_id = s.farmer_id
  WHERE s.year = 2026 AND s.month = 2
),
prev_month AS (
  SELECT f.route, f.farmer_id, s.total_kg AS prev_kg
  FROM farmers f
  JOIN farmer_performance_summary s ON f.farmer_id = s.farmer_id
  WHERE s.year = 2026 AND s.month = 1
),
all_farmers AS (
  SELECT f.farmer_id, f.route,
         COALESCE(c.current_kg, 0) AS current_kg,
         COALESCE(p.prev_kg, 0) AS prev_kg
  FROM farmers f
  LEFT JOIN current_month c ON f.farmer_id = c.farmer_id
  LEFT JOIN prev_month p ON f.farmer_id = p.farmer_id
)
SELECT route,
       COUNT(CASE WHEN current_kg > 0 THEN 1 END) AS active_farmers,
       COUNT(CASE WHEN current_kg > 0 AND prev_kg = 0 THEN 1 END) AS new_farmers,
       COUNT(CASE WHEN current_kg > prev_kg AND prev_kg > 0 THEN 1 END) AS improved,
       COUNT(CASE WHEN current_kg < prev_kg AND prev_kg > 0 THEN 1 END) AS declined,
       COUNT(CASE WHEN current_kg = 0 AND prev_kg > 0 THEN 1 END) AS stopped
FROM all_farmers
GROUP BY route
ORDER BY route;

-- 6. Dashboard summary query (total farmers and total kg for a specific month)
SELECT COUNT(DISTINCT farmer_id) AS total_farmers,
       SUM(total_kg) AS total_kg
FROM farmer_performance_summary
WHERE year = 2026 AND month = 2;  -- adjust year/month as needed

-- 7. Check for missing data in farmer_performance_summary
SELECT COUNT(*) AS total_rows FROM farmer_performance_summary;
SELECT COUNT(DISTINCT farmer_id) FROM farmers;
-- If the first is much smaller, you may need to generate zero‑kg records for all farmer-month combinations.

-- 8. Verify data types of key columns in farmer_performance_summary
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'farmer_performance_summary' 
  AND column_name IN ('total_kg', 'deliveries_count', 'year', 'month');

-- 9. Check that farmers are linked to buying centers
SELECT COUNT(*) FROM buying_centers;
SELECT COUNT(*) FROM farmers WHERE buying_center_id IS NOT NULL;

-- 10. Full report service query (equivalent to getFarmerMonthly)
WITH monthly AS (
  SELECT 
    f.farmer_id,
    f.farmer_code,
    f.full_name,
    f.route,
    f.buying_center_id,
    f.created_at AS registration_date,
    s.year,
    s.month,
    COALESCE(s.total_kg, 0) AS total_kg,
    s.deliveries_count,
    LAG(COALESCE(s.total_kg, 0)) OVER (
      PARTITION BY f.farmer_id 
      ORDER BY s.year, s.month
    ) AS prev_total
  FROM farmers f
  LEFT JOIN farmer_performance_summary s 
    ON f.farmer_id = s.farmer_id
)
SELECT 
  farmer_id,
  farmer_code,
  full_name,
  route,
  buying_center_id,
  year,
  month,
  total_kg,
  deliveries_count,
  prev_total,
  CASE
    WHEN total_kg > 0 
         AND year = EXTRACT(YEAR FROM registration_date) 
         AND month = EXTRACT(MONTH FROM registration_date)
    THEN 'New_Farmer'
    WHEN total_kg > 0 AND (prev_total IS NULL OR prev_total = 0)
    THEN 'Activated'
    WHEN total_kg = 0 AND prev_total > 0
    THEN 'Stopped'
    WHEN total_kg > prev_total
    THEN 'Improved'
    WHEN total_kg < prev_total
    THEN 'Declined'
    ELSE 'Consistent'
  END AS trend_status
FROM monthly
WHERE year = 2026 AND month = 2   -- adjust year/month as needed
ORDER BY route, full_name;