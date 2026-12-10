USE voting;

CREATE TEMPORARY TABLE desired_candidates (
    election_id INT NOT NULL,
    party_id INT NOT NULL,
    candidate_order INT NOT NULL,
    candidate_name VARCHAR(100) NOT NULL,
    PRIMARY KEY (election_id, candidate_order)
);

INSERT INTO desired_candidates (election_id, party_id, candidate_order, candidate_name) VALUES
(110, 3010, 1, 'Reyansh'),
(110, 3010, 2, 'Anvi'),
(110, 3010, 3, 'Ishita'),
(111, 3011, 1, 'Nandini'),
(111, 3011, 2, 'Aarohi'),
(111, 3011, 3, 'Dhruv'),
(112, 3012, 1, 'Rohan'),
(112, 3012, 2, 'Saanvi'),
(112, 3012, 3, 'Mehul'),
(114, 3014, 1, 'Arnav'),
(114, 3014, 2, 'Anaya'),
(114, 3014, 3, 'Kavitha'),
(115, 3015, 1, 'Vivaan'),
(115, 3015, 2, 'Aaradhya'),
(115, 3015, 3, 'Tanvi'),
(122, 3022, 1, 'Arnav'),
(122, 3022, 2, 'Anaya'),
(122, 3022, 3, 'Sana'),
(123, 3023, 1, 'Vivaan'),
(123, 3023, 2, 'Aaradhya'),
(123, 3023, 3, 'Diya'),
(124, 3024, 1, 'Ishaan'),
(124, 3024, 2, 'Myra'),
(124, 3024, 3, 'Nikhil'),
(125, 3014, 1, 'Kabir'),
(125, 3014, 2, 'Tara'),
(125, 3014, 3, 'Kavitha'),
(128, 3027, 1, 'Rohan'),
(128, 3027, 2, 'Saanvi'),
(128, 3027, 3, 'Pranav'),
(129, 3028, 1, 'Kavin Raj (Demo)'),
(129, 3028, 2, 'Nila Varma (Demo)'),
(129, 3028, 3, 'Riya (Demo)'),
(130, 3029, 1, 'Devika Rao (Demo)'),
(130, 3029, 2, 'Arjun Das (Demo)'),
(130, 3029, 3, 'Aman (Demo)');

START TRANSACTION;

UPDATE election_parties
SET party_id = CASE election_id
    WHEN 125 THEN 3014
    WHEN 126 THEN 3025
    WHEN 127 THEN 3026
    WHEN 128 THEN 3027
    WHEN 129 THEN 3028
    WHEN 130 THEN 3029
END
WHERE election_id BETWEEN 125 AND 130;

UPDATE candidates
SET party_id = CASE election_id
    WHEN 125 THEN 3014
    WHEN 126 THEN 3025
    WHEN 127 THEN 3026
    WHEN 128 THEN 3027
    WHEN 129 THEN 3028
    WHEN 130 THEN 3029
END
WHERE election_id BETWEEN 125 AND 130;

CREATE TEMPORARY TABLE existing_candidate_counts AS
SELECT election_id, COUNT(*) AS candidate_count
FROM candidates
GROUP BY election_id;

CREATE TEMPORARY TABLE candidate_id_seed AS
SELECT COALESCE(MAX(candidate_id), 0) AS max_candidate_id
FROM candidates;

INSERT INTO candidates (candidate_id, candidate_name, party_id, election_id)
WITH missing_candidates AS (
    SELECT
        desired_candidates.*,
        ROW_NUMBER() OVER (ORDER BY desired_candidates.election_id, desired_candidates.candidate_order) AS sequence_number
    FROM desired_candidates
    LEFT JOIN existing_candidate_counts
        ON existing_candidate_counts.election_id = desired_candidates.election_id
    WHERE desired_candidates.candidate_order > COALESCE(existing_candidate_counts.candidate_count, 0)
)
SELECT
    candidate_id_seed.max_candidate_id + missing_candidates.sequence_number,
    missing_candidates.candidate_name,
    missing_candidates.party_id,
    missing_candidates.election_id
FROM missing_candidates
CROSS JOIN candidate_id_seed
ORDER BY missing_candidates.election_id, missing_candidates.candidate_order;

DROP TEMPORARY TABLE desired_candidates;
DROP TEMPORARY TABLE existing_candidate_counts;
DROP TEMPORARY TABLE candidate_id_seed;

COMMIT;
