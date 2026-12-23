# SafiriSmart transit data verification report

Research checked: 2026-12-23

## Findings and limits

The Digital Matatus project publishes a Nairobi matatu map and GTFS releases. Its map page lists the latest supplied GTFS feed as dated 2019-05-30; that feed's service period ends in 2020. The project describes field collection and notes that Nairobi routes, stops, frequencies, schedules, and fares can change. This is historical evidence, not confirmation that any listed service still operates.

No current official operator or credible local source confirming the operation of a specific route, its current stages, or its fare could be verified for this import. Consequently, the three historical candidates below are not described as current services; a Super Admin must verify them against a current source before approval. No current bus service or operator was added without route-level evidence.

Sources:

- Digital Matatus map and data releases: https://digitalmatatus.com/map.html
- Digital Matatus collection and GTFS methodology: https://digitalmatatus.com/
- Historical 2019 GTFS feed: https://digitalmatatus.com/data/GTFS_FEED_2019.zip

The import command uses route names and the first listed trip's stop sequence from that feed. Every imported candidate and stage stores the feed reference and source date (`2019-05-30`), remains **Pending Verification**, and has no verified-source timestamp. The records must not be presented as current travel guidance. No current operator or fare source was established. No coordinates were imported; historical feed coordinates are not used as proof of current stop locations.

## Historical route candidates prepared

| Route | Historical name | Stop sequence in the selected 2019 trip | Current status |
| --- | --- | --- | --- |
| 11A | Odeon-Aga Khan-Highridge | Highridge/Kwa Mosque/Mwisho → Nish Raaj Estate → Nish Raaj Estate/Kusi Lane → Amani Plaza → Coca Cola Depot → Nakumatt Stage → Arya Girls' Secondary School → Doctor's Park → Aga Khan Hospital Entrance → Aga Khan Hospital Stage → Aga Khan Hospital Stage 2 → 3rd Parklands Avenue/Aga Kan Hospital Junction → 2nd Parklands Avenue → Aga Khan Academy → Stima Plaza → Jamhuri High School → Ngara → Globe → Odeon | Pending current operation, stop sequence, and source verification |
| 23W | Nation Building-Museum Hill-Graffins College-Westlands | Westlands Terminal → Mpaka road → Grafins College → Aga Khan hospital → Kobil/K1 → Parklands Sports Club → Red Ruby → Museum → Shirika House → Globe → Koja | Pending current operation, stop sequence, and source verification |
| 45K | Odeon-Pangani-Roysabu-Githurai-KU | KU → Kahawa Sukari → Kahawa Wendani → Githurai → Car Wash → Roysambu Footbridge → Stadium → Safari Park → Garden City/Homeland Inn → Roasters → Allsops → Drive In → KCA/Survey → Utalii → Muthaiga → Pangani/Muthaiga Footbridge → Guru Nanak → Desai → Ngara Stage → Koja → Odeon | Pending current operation, stop sequence, and source verification |

These entries are candidates from a historical feed, not verified current routes. They include no fare, operator, or coordinate claims.

## Legacy sample cleanup

The removed `seed-demo` command previously created or overwrote these six fictional route records:

- `cbd-westlands` / `SAMPLE-001`
- `cbd-karen` / `SAMPLE-002`
- `cbd-thika` / `SAMPLE-003`
- `cbd-rongai` / `SAMPLE-004`
- `cbd-umoja` / `SAMPLE-005`
- `cbd-kikuyu` / `SAMPLE-006`

It also created pending fares with the explicit note “Illustrative estimate only. This fare is unverified and is not travel guidance.” and a disabled `demo-operator@example.invalid` account with the `SAMPLE-ONLY-NOT-REAL` license marker.

The `remove-sample-data` command targets only those exact sample identifiers/markers and the exact sample operator markers. It deletes unreferenced sample routes and related records, but sanitizes and archives any sample route linked to journeys, saved routes, reports, or submissions so user history is retained. It removes the sample stages and explicitly marked fake fares from archived routes as well. It deletes the fake operator account only when it is disabled and has no associated records. The command prints the counts and can safely be rerun.



## Database application status

The database migration was successfully applied to the PostgreSQL database `safiri_smart_db`.

- Current migration revision: `b72f1a9c34de (head)`
- Migration heads: `b72f1a9c34de (head)`
- Database connection uses the table-owning application database user.
- The migration upgrade completed successfully.

The `remove-sample-data` command was executed successfully. It removed the six known illustrative sample routes, their sample fare records, and the disabled sample operator account. Its safeguards preserve routes containing genuine user data.

The `import-historical-route-candidates` command was also executed successfully:

- 3 historical route candidates imported.
- 51 historical stages imported.
- All candidates remain pending verification.
- No fares, operators, or coordinates were imported.

The historical candidates are not publicly approved travel guidance. A Super Admin must establish current route operation, stage sequence, and source evidence before approving them. Each stage's coordinates must also be independently verified before they are exposed publicly.

The import command is idempotent for its reserved route slugs and does not overwrite existing records.

Route and fare approvals require source references and dates. Route approval additionally requires source verification for every stage. Editing relevant approved route, stage, or fare information returns it to review.
