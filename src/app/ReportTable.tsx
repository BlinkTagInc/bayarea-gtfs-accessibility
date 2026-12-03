import type { AccessibilityCheck } from 'gtfs-accessibility-validator';

const columns = [
  {
    id: 'tripsWithWheelchairAccessibility',
    label: 'wheelchair_accessible in trips.txt',
    showValue: true,
  },
  {
    id: 'stopsWithWheelchairBoarding',
    label: 'wheelchair_boarding in stops.txt',
    showValue: true,
  },
  { id: 'stopsWithTTSStopName', label: 'tts_stop_name in stops.txt' },
  { id: 'hasLevels', label: 'has levels.txt', regionalFile: 'levels.txt' },
  {
    id: 'hasPathways',
    label: 'has pathways.txt',
    regionalFile: 'pathways.txt',
  },
  {
    id: 'routeColorContrastIsValid',
    label: 'route_color contrast ratio ok',
    showValue: true,
  },
];

export const ReportTable = async () => {
  // Read accessibility json from vercel blob
  const response = await fetch(
    'https://vzk68paqupzrscvv.public.blob.vercel-storage.com/gtfs-accessibility-report.json',
    {
      next: {
        revalidate: 3600, // 1 hour
      },
    },
  );
  const results: {
    stats: AccessibilityCheck[];
    agency: string;
    feed_version: string;
    feed_start_date: string;
    feed_end_date: string;
    gtfs_url: string;
    validation_date: string;
  }[] = await response.json();

  const dateFormatter = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <>
      <div>
        Updated{' '}
        {results[0]?.validation_date &&
          dateFormatter.format(new Date(results[0]?.validation_date))}
      </div>
      <table className="mt-2">
        <thead>
          <tr>
            <th>Agency</th>
            {columns.map((column) => (
              <th key={column.id} className="text-sm w-[120px]">
                <a href={`#${column.id}`}>{column.label}</a>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {results.map((result) => (
            <tr key={result.agency}>
              <td>
                <a href={result.gtfs_url} title="Download GTFS">
                  {result.agency}
                </a>
              </td>
              {columns.map((column) => {
                const check = result.stats.find(
                  (stat) => stat.id === column.id,
                );
                if (
                  column.regionalFile &&
                  result.gtfs_url.includes('api.511.org')
                ) {
                  return (
                    <td
                      key={column.id}
                      title={`${column.regionalFile} is present in the 511.org regional feed`}
                    >
                      ✅
                    </td>
                  );
                }
                if (!check || check.status === 'not-applicable') {
                  return (
                    <td key={column.id} title={check?.name}>
                      N/A
                    </td>
                  );
                }
                if (check.status === 'pass') {
                  return <td key={column.id}>✅</td>;
                }

                const routes = check.routes
                  ?.map(
                    (route) =>
                      [route.route_short_name, route.route_long_name]
                        .filter(Boolean)
                        .join(' ') || route.route_id,
                  )
                  .join(', ');
                return (
                  <td
                    key={column.id}
                    title={routes ? `${check.name}: ${routes}` : check.name}
                  >
                    <span className="text-red-800 font-bold">
                      ❌{column.showValue && ` ${check.value}`}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};
