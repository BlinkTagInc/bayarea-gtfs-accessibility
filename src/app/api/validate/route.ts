import { put } from '@vercel/blob';
import { validateAccessibility } from 'gtfs-accessibility-validator';
import { sortBy } from 'lodash';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

import agencies from '@/data/agencies.json';

export const maxDuration = 300; // 5 minutes

export const GET = async () => {
  const headersList = await headers();
  const authorizationHeader = headersList.get('authorization');

  if (
    !authorizationHeader ||
    authorizationHeader.replace('Bearer ', '') !== process.env.CRON_SECRET
  ) {
    return NextResponse.json(
      {
        error: 'Invalid Token',
        success: false,
      },
      { status: 401 },
    );
  }

  const results = [];

  for (const agency of agencies) {
    const {
      sources: [source],
    } = await validateAccessibility({
      sources: [
        {
          sourceId: agency.agency_key,
          schedule: {
            url: agency.url,
            timeoutMs: 30_000,
            // Keep the nightly import focused on the files used by the checks.
            excludeFiles: [
              'areas.txt',
              'attributions.txt',
              'booking_rules.txt',
              'calendar_dates.txt',
              'calendar.txt',
              'fare_attributes.txt',
              'fare_leg_join_rules.txt',
              'fare_leg_rules.txt',
              'fare_media.txt',
              'fare_products.txt',
              'fare_rules.txt',
              'fare_transfer_rules.txt',
              'frequencies.txt',
              'location_group_stops.txt',
              'location_groups.txt',
              'locations.geojson',
              'networks.txt',
              'rider_categories.txt',
              'route_networks.txt',
              'shapes.txt',
              'stop_areas.txt',
              'stop_times.txt',
              'timeframes.txt',
              'transfers.txt',
              'translations.txt',
            ],
            import: { validation: { onDuplicateKey: 'keep-first' } },
          },
        },
      ],
    });

    // Remove API key from gtfsUrl
    const cleanedGtfsUrl = agency.url
      .replace(/(api_key=)([^&]*)/, '$1YOUR_API_KEY')
      .replace(/(token=)([^&]*)/, '$1YOUR_API_KEY');

    results.push({
      stats: source.checks,
      agency: source.agencies.filter(Boolean).join(', ') || source.sourceId,
      feed_version: source.feedInfo.map((feed) => feed.version).join(', '),
      feed_start_date: source.feedInfo.map((feed) => feed.startDate).join(', '),
      feed_end_date: source.feedInfo.map((feed) => feed.endDate).join(', '),
      gtfs_url: cleanedGtfsUrl,
      validation_date: new Date().toISOString(),
    });
  }

  await put(
    'gtfs-accessibility-report.json',
    JSON.stringify(sortBy(results, 'agency')),
    {
      access: 'public',
      addRandomSuffix: false,
      cacheControlMaxAge: 0, // 1 hour
      allowOverwrite: true,
    },
  );

  return NextResponse.json(
    {
      success: true,
    },
    {
      headers: {
        'Cache-Control': 'no-cache',
      },
    },
  );
};
